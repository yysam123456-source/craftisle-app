/**
 * Audio Studio core — deterministic, in-browser audio processing.
 *
 * Design choice: decoding uses the Web Audio API (required to read mp3/m4a/ogg),
 * but every edit works directly on Float32Array samples. This avoids
 * OfflineAudioContext scheduling quirks and keeps all operations testable.
 * Nothing is uploaded; the final result is encoded to a WAV Blob locally.
 *
 * Honest limits:
 * - Speed change resamples and therefore also changes pitch (no phase vocoder).
 * - "Normalize -16" targets ~ -16 dBFS RMS, which approximates but is NOT a
 *   broadcast-grade -16 LUFS (K-weighted) measurement.
 * - Input formats depend on what the browser's decodeAudioData supports.
 */

export interface AudioData {
  channels: Float32Array[];
  sampleRate: number;
  name: string;
}

export type AudioOp =
  | { type: "trim"; start: number; end: number } // seconds
  | { type: "gain"; db: number }
  | { type: "fade"; inSec: number; outSec: number }
  | { type: "reverse" }
  | { type: "speed"; rate: number }
  | { type: "removeSilence"; thresholdDb: number; minSilenceMs: number; padMs: number }
  | { type: "mono" }
  | { type: "normalize"; mode: "peak" | "rms"; targetDb: number };

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const dbToGain = (db: number) => Math.pow(10, db / 20);
const gainToDb = (g: number) => 20 * Math.log10(Math.max(g, 1e-9));

/** Decode any browser-supported audio file into raw channel data. */
export async function decodeFile(file: File): Promise<AudioData> {
  const ctx = new AudioContext();
  try {
    const buffer = await ctx.decodeAudioData(await file.arrayBuffer());
    const channels: Float32Array[] = [];
    for (let i = 0; i < buffer.numberOfChannels; i += 1) {
      channels.push(new Float32Array(buffer.getChannelData(i)));
    }
    return { channels, sampleRate: buffer.sampleRate, name: file.name };
  } finally {
    void ctx.close();
  }
}

export function durationOf(data: AudioData): number {
  return data.channels[0]?.length / data.sampleRate || 0;
}

/** Sequentially concatenate tracks. Later tracks are resampled to the first's rate. */
export function joinTracks(tracks: AudioData[]): AudioData | null {
  if (!tracks.length) return null;
  const rate = tracks[0].sampleRate;
  const channels = Math.max(...tracks.map((t) => t.channels.length));
  const total = tracks.reduce((sum, t) => sum + Math.round(durationOf(t) * rate), 0);
  const out = Array.from({ length: channels }, () => new Float32Array(total));
  let offset = 0;
  for (const t of tracks) {
    const frames = Math.round(durationOf(t) * rate);
    for (let c = 0; c < channels; c += 1) {
      const src = t.channels[Math.min(c, t.channels.length - 1)];
      for (let i = 0; i < frames; i += 1) {
        const pos = (i / rate) * t.sampleRate;
        const i0 = Math.floor(pos);
        const frac = pos - i0;
        const a = src[i0] || 0;
        const b = src[i0 + 1] ?? a;
        out[c][offset + i] = a + (b - a) * frac;
      }
    }
    offset += frames;
  }
  return { channels: out, sampleRate: rate, name: tracks[0].name };
}

/** Apply a list of operations. Each op returns a fresh AudioData. */
export function applyOps(input: AudioData, ops: AudioOp[]): AudioData {
  let data: AudioData = {
    channels: input.channels.map((c) => new Float32Array(c)),
    sampleRate: input.sampleRate,
    name: input.name,
  };
  for (const op of ops) data = applyOp(data, op);
  return data;
}

function applyOp(data: AudioData, op: AudioOp): AudioData {
  const rate = data.sampleRate;
  switch (op.type) {
    case "trim": {
      const from = Math.max(0, Math.floor(op.start * rate));
      const to = Math.min(data.channels[0].length, Math.floor(op.end * rate));
      const channels = data.channels.map((c) => c.slice(from, Math.max(from, to)));
      return { ...data, channels };
    }
    case "gain": {
      const g = dbToGain(op.db);
      return {
        ...data,
        channels: data.channels.map((c) => c.map((v) => clampSample(v * g))),
      };
    }
    case "fade": {
      const inFrames = Math.floor(op.inSec * rate);
      const outFrames = Math.floor(op.outSec * rate);
      return {
        ...data,
        channels: data.channels.map((c) => {
          const next = new Float32Array(c);
          const len = next.length;
          for (let i = 0; i < len; i += 1) {
            let g = 1;
            if (inFrames > 0 && i < inFrames) g = i / inFrames;
            if (outFrames > 0 && i > len - outFrames) g = Math.min(g, (len - i) / outFrames);
            next[i] *= g;
          }
          return next;
        }),
      };
    }
    case "reverse":
      return {
        ...data,
        channels: data.channels.map((c) => new Float32Array(c).reverse()),
      };
    case "speed": {
      const r = Math.max(0.25, Math.min(4, op.rate || 1));
      const len = Math.floor(data.channels[0].length / r);
      return {
        ...data,
        channels: data.channels.map((c) => {
          const next = new Float32Array(len);
          for (let i = 0; i < len; i += 1) {
            const pos = i * r;
            const i0 = Math.floor(pos);
            const frac = pos - i0;
            const a = c[i0] || 0;
            const b = c[i0 + 1] ?? a;
            next[i] = a + (b - a) * frac;
          }
          return next;
        }),
      };
    }
    case "mono": {
      const c = data.channels;
      const mixed = new Float32Array(c[0]?.length || 0);
      for (let i = 0; i < mixed.length; i += 1) {
        let sum = 0;
        for (const ch of c) sum += ch[i] || 0;
        mixed[i] = sum / c.length;
      }
      return { ...data, channels: [mixed] };
    }
    case "removeSilence": {
      const threshold = dbToGain(op.thresholdDb);
      const minSil = Math.floor((op.minSilenceMs / 1000) * rate);
      const pad = Math.floor((op.padMs / 1000) * rate);
      const keep: number[] = [];
      const len = data.channels[0].length;
      let silent = 0;
      let runStart = 0;
      for (let i = 0; i < len; i += 1) {
        let peak = 0;
        for (const c of data.channels) peak = Math.max(peak, Math.abs(c[i] || 0));
        if (peak < threshold) {
          if (silent === 0) runStart = i;
          silent += 1;
        } else {
          if (silent >= minSil) {
            for (let j = Math.max(0, runStart - pad); j < Math.min(len, i + pad); j += 1) keep.push(j);
          } else {
            for (let j = i - silent; j < i; j += 1) keep.push(j);
          }
          silent = 0;
        }
      }
      if (silent >= minSil) {
        for (let j = Math.max(0, runStart - pad); j < len; j += 1) keep.push(j);
      } else {
        for (let j = len - silent; j < len; j += 1) keep.push(j);
      }
      return {
        ...data,
        channels: data.channels.map((c) => Float32Array.from(keep, (i) => c[i])),
      };
    }
    case "normalize": {
      let peak = 0;
      let sumSq = 0;
      let count = 0;
      for (const c of data.channels) {
        for (let i = 0; i < c.length; i += 1) {
          const v = Math.abs(c[i]);
          if (v > peak) peak = v;
          sumSq += c[i] * c[i];
          count += 1;
        }
      }
      const rms = Math.sqrt(sumSq / Math.max(1, count));
      const measured = op.mode === "peak" ? peak : rms;
      if (measured < 1e-9) return data;
      const g = dbToGain(op.targetDb) / measured;
      return {
        ...data,
        channels: data.channels.map((c) => c.map((v) => clampSample(v * g))),
      };
    }
  }
}

const clampSample = (v: number) => (v > 1 ? 1 : v < -1 ? -1 : v);

/** Downsampled absolute peaks for waveform drawing. */
export function computePeaks(data: AudioData, buckets = 800): number[] {
  const c = data.channels[0];
  if (!c) return [];
  const step = Math.max(1, Math.floor(c.length / buckets));
  const peaks: number[] = [];
  for (let i = 0; i < c.length; i += step) {
    let peak = 0;
    for (let j = i; j < Math.min(c.length, i + step); j += 1) peak = Math.max(peak, Math.abs(c[j]));
    peaks.push(peak);
  }
  return peaks;
}

export interface LevelInfo {
  duration: number;
  peakDb: number;
  rmsDb: number;
  channels: number;
  sampleRate: number;
}

export function analyze(data: AudioData): LevelInfo {
  let peak = 0;
  let sumSq = 0;
  let count = 0;
  for (const c of data.channels) {
    for (let i = 0; i < c.length; i += 1) {
      peak = Math.max(peak, Math.abs(c[i]));
      sumSq += c[i] * c[i];
      count += 1;
    }
  }
  return {
    duration: durationOf(data),
    peakDb: gainToDb(peak),
    rmsDb: gainToDb(Math.sqrt(sumSq / Math.max(1, count))),
    channels: data.channels.length,
    sampleRate: data.sampleRate,
  };
}

/** Encode to 16-bit PCM WAV (single-pass, no dependency). */
export function encodeWav(data: AudioData): Blob {
  const channels = data.channels;
  const frames = channels[0]?.length || 0;
  const bytesPerSample = 2;
  const blockAlign = channels.length * bytesPerSample;
  const buffer = new ArrayBuffer(44 + frames * blockAlign);
  const view = new DataView(buffer);
  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i += 1) view.setUint8(offset + i, s.charCodeAt(i));
  };
  writeStr(0, "RIFF");
  view.setUint32(4, 36 + frames * blockAlign, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, channels.length, true);
  view.setUint32(24, data.sampleRate, true);
  view.setUint32(28, data.sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true);
  writeStr(36, "data");
  view.setUint32(40, frames * blockAlign, true);
  let offset = 44;
  for (let i = 0; i < frames; i += 1) {
    for (const c of channels) {
      const s = Math.max(-1, Math.min(1, c[i] || 0));
      view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
      offset += bytesPerSample;
    }
  }
  return new Blob([buffer], { type: "audio/wav" });
}

/** Creator presets — honest approximation, not broadcast LUFS compliance. */
export const AUDIO_PRESETS: Record<string, AudioOp[]> = {
  podcast: [
    { type: "removeSilence", thresholdDb: -42, minSilenceMs: 600, padMs: 180 },
    { type: "normalize", mode: "rms", targetDb: -16 },
    { type: "fade", inSec: 0.02, outSec: 0.02 },
  ],
  voiceover: [
    { type: "removeSilence", thresholdDb: -48, minSilenceMs: 350, padMs: 120 },
    { type: "normalize", mode: "peak", targetDb: -3 },
    { type: "fade", inSec: 0.01, outSec: 0.01 },
  ],
  "quiet-master": [
    { type: "normalize", mode: "rms", targetDb: -20 },
    { type: "fade", inSec: 0.05, outSec: 0.05 },
  ],
};
