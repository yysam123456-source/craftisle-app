/**
 * WAV encoding and parsing.
 *
 * Every browser can decode MP3 and M4A but none can write them, so anything that
 * edits audio has to hand back an uncompressed format: WAV. Sixteen-bit PCM is
 * the compatibility choice — a third of a FLAC and readable by literally
 * everything — with 24-bit and 32-bit float offered for mastering chains.
 *
 * Channel order is interleaved on the wire and de-interleaved here, because an
 * array of channel arrays is what every operation on this site actually wants.
 */

export interface AudioData {
  sampleRate: number;
  /** One Float32Array per channel, samples in -1..1. */
  channels: Float32Array[];
}

export type BitDepth = 16 | 24 | 32;

const RIFF_HEADER = 44;

export function encodeWav(audio: AudioData, bitDepth: BitDepth = 16): Uint8Array {
  const { sampleRate, channels } = audio;
  if (channels.length === 0) throw new Error("没有声道可写。");
  const frameCount = channels[0].length;
  const channelCount = channels.length;
  const bytesPerSample = bitDepth === 16 ? 2 : bitDepth === 24 ? 3 : 4;
  const isFloat = bitDepth === 32;
  const blockAlign = channelCount * bytesPerSample;
  const dataSize = frameCount * blockAlign;
  const buffer = new ArrayBuffer(RIFF_HEADER + dataSize);
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);

  writeAscii(bytes, 0, "RIFF");
  view.setUint32(4, 36 + dataSize, true);
  writeAscii(bytes, 8, "WAVE");
  writeAscii(bytes, 12, "fmt ");
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, isFloat ? 3 : 1, true); // 3 = IEEE float, 1 = PCM
  view.setUint16(22, channelCount, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitDepth, true);
  writeAscii(bytes, 36, "data");
  view.setUint32(40, dataSize, true);

  let offset = RIFF_HEADER;
  for (let frame = 0; frame < frameCount; frame += 1) {
    for (let channel = 0; channel < channelCount; channel += 1) {
      const sample = clampSample(channels[channel][frame]);
      if (isFloat) {
        view.setFloat32(offset, sample, true);
        offset += 4;
      } else if (bitDepth === 24) {
        const value = Math.round(sample * 8388607);
        bytes[offset] = value & 0xff;
        bytes[offset + 1] = (value >> 8) & 0xff;
        bytes[offset + 2] = (value >> 16) & 0xff;
        offset += 3;
      } else {
        view.setInt16(offset, Math.round(sample * 32767), true);
        offset += 2;
      }
    }
  }
  return new Uint8Array(buffer);
}

export function parseWav(bytes: Uint8Array): AudioData {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (readAscii(bytes, 0, 4) !== "RIFF" || readAscii(bytes, 8, 4) !== "WAVE") {
    throw new Error("这不是 WAV 文件（缺少 RIFF/WAVE 头）。");
  }

  let offset = 12;
  let format = 0;
  let channelCount = 0;
  let sampleRate = 0;
  let bitDepth = 0;
  let dataStart = -1;
  let dataSize = 0;

  // Chunks can appear in any order and unknown ones must be skipped by size,
  // which is why this walks the file instead of assuming the canonical 44 bytes.
  while (offset + 8 <= bytes.length) {
    const id = readAscii(bytes, offset, 4);
    const size = view.getUint32(offset + 4, true);
    const body = offset + 8;
    if (id === "fmt ") {
      format = view.getUint16(body, true);
      channelCount = view.getUint16(body + 2, true);
      sampleRate = view.getUint32(body + 4, true);
      bitDepth = view.getUint16(body + 14, true);
    } else if (id === "data") {
      dataStart = body;
      dataSize = Math.min(size, bytes.length - body);
    }
    offset = body + size + (size % 2); // chunks are word-aligned
  }

  if (dataStart < 0) throw new Error("WAV 里没有 data 段。");
  if (channelCount === 0 || sampleRate === 0) throw new Error("WAV 的 fmt 段不完整。");

  const isFloat = format === 3 || (format === 0xfffe && bitDepth === 32);
  const bytesPerSample = bitDepth / 8;
  const frameCount = Math.floor(dataSize / (bytesPerSample * channelCount));
  const channels = Array.from({ length: channelCount }, () => new Float32Array(frameCount));

  for (let frame = 0; frame < frameCount; frame += 1) {
    for (let channel = 0; channel < channelCount; channel += 1) {
      const at = dataStart + (frame * channelCount + channel) * bytesPerSample;
      let value: number;
      if (isFloat) value = view.getFloat32(at, true);
      else if (bitDepth === 24) {
        const raw = bytes[at] | (bytes[at + 1] << 8) | (bytes[at + 2] << 16);
        value = (raw & 0x800000 ? raw - 0x1000000 : raw) / 8388607;
      } else if (bitDepth === 16) value = view.getInt16(at, true) / 32767;
      else value = (view.getInt8(at) || 0) / 127;
      channels[channel][frame] = value;
    }
  }

  return { sampleRate, channels };
}

export function durationSeconds(audio: AudioData): number {
  if (audio.channels.length === 0 || audio.sampleRate === 0) return 0;
  return audio.channels[0].length / audio.sampleRate;
}

/** Highest absolute sample across channels, 0..1 — what a meter shows. */
export function peakLevel(audio: AudioData): number {
  let peak = 0;
  for (const channel of audio.channels) {
    for (let index = 0; index < channel.length; index += 1) {
      const value = Math.abs(channel[index]);
      if (value > peak) peak = value;
    }
  }
  return peak;
}

/** dBFS for a linear peak; −∞ becomes -Infinity rather than NaN. */
export function peakToDb(peak: number): number {
  return peak <= 0 ? -Infinity : 20 * Math.log10(peak);
}

export function formatDuration(seconds: number): string {
  const total = Math.max(0, Math.round(seconds * 1000) / 1000);
  const minutes = Math.floor(total / 60);
  const rest = total - minutes * 60;
  return `${minutes}:${rest.toFixed(2).padStart(5, "0")}`;
}

function clampSample(value: number): number {
  if (Number.isNaN(value)) return 0;
  return value < -1 ? -1 : value > 1 ? 1 : value;
}

function writeAscii(bytes: Uint8Array, offset: number, text: string): void {
  for (let index = 0; index < text.length; index += 1) bytes[offset + index] = text.charCodeAt(index);
}

function readAscii(bytes: Uint8Array, offset: number, length: number): string {
  let out = "";
  for (let index = 0; index < length; index += 1) out += String.fromCharCode(bytes[offset + index]);
  return out;
}
