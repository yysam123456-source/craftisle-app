/**
 * AIFF / AIFF-C writing.
 *
 * AIFF is the uncompressed container that Pro Tools and Logic still prefer, and
 * unlike WAV it stores samples big-endian with an 80-bit extended float sample
 * rate. Browsers play AIFF but none of them encode it, which is the reason this
 * module exists.
 */

import type { AudioData } from "./wav";

function writeExt80(view: DataView, offset: number, value: number): void {
  // 80-bit IEEE 754 extended: sign + 15-bit exponent + explicit integer bit +
  // 63 fraction bits. Sample rates are small positive integers, so the
  // normalisation is a bit-length search rather than a full float encode.
  let exponent = 0;
  let mantissa = 0n;
  if (value > 0) {
    exponent = Math.floor(Math.log2(value));
    const scaled = value / Math.pow(2, exponent);
    // 1.xxx with 63 fraction bits
    mantissa = BigInt(Math.round(scaled * Math.pow(2, 63)));
  }
  const biased = value > 0 ? exponent + 16383 : 0;
  view.setUint16(offset, biased, false);
  view.setBigUint64(offset + 2, mantissa, false);
}

function writeFourCC(view: DataView, offset: number, text: string): void {
  for (let index = 0; index < 4; index += 1) view.setUint8(offset + index, text.charCodeAt(index));
}

export function encodeAiff(audio: AudioData, bitDepth: 16 | 24 = 16): Uint8Array {
  const channels = audio.channels.length;
  const frames = audio.channels[0]?.length ?? 0;
  const bytesPerSample = bitDepth / 8;
  const dataBytes = frames * channels * bytesPerSample;
  const commSize = 18;
  const ssndSize = 8 + dataBytes;
  // FORM header 12 bytes; two chunks, each 8 bytes of header.
  const total = 12 + (8 + commSize) + (8 + ssndSize);
  const buffer = new ArrayBuffer(total + (total % 2));
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);

  writeFourCC(view, 0, "FORM");
  view.setUint32(4, total - 8, false);
  writeFourCC(view, 8, "AIFF");

  let cursor = 12;
  writeFourCC(view, cursor, "COMM");
  view.setUint32(cursor + 4, commSize, false);
  view.setInt16(cursor + 8, channels, false);
  view.setUint32(cursor + 10, frames, false);
  view.setInt16(cursor + 14, bitDepth, false);
  writeExt80(view, cursor + 16, audio.sampleRate);
  cursor += 8 + commSize;

  writeFourCC(view, cursor, "SSND");
  view.setUint32(cursor + 4, ssndSize, false);
  view.setUint32(cursor + 8, 0, false); // offset
  view.setUint32(cursor + 12, 0, false); // block size
  let out = cursor + 16;

  // AIFF interleaves channels and writes big-endian samples.
  for (let frame = 0; frame < frames; frame += 1) {
    for (let channel = 0; channel < channels; channel += 1) {
      const sample = Math.max(-1, Math.min(1, audio.channels[channel][frame] ?? 0));
      if (bitDepth === 16) {
        view.setInt16(out, Math.round(sample * 32767), false);
        out += 2;
      } else {
        const value = Math.round(sample * 8388607);
        bytes[out] = (value >> 16) & 0xff;
        bytes[out + 1] = (value >> 8) & 0xff;
        bytes[out + 2] = value & 0xff;
        out += 3;
      }
    }
  }
  return bytes;
}

/** Read the format chunk, enough to inspect or re-encode a file we just wrote. */
export function readAiffHeader(bytes: Uint8Array): { channels: number; frames: number; bitDepth: number; sampleRate: number } | null {
  if (bytes.length < 12) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const tag = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]);
  if (tag !== "FORM") return null;
  let cursor = 12;
  while (cursor + 8 <= bytes.length) {
    const id = String.fromCharCode(bytes[cursor], bytes[cursor + 1], bytes[cursor + 2], bytes[cursor + 3]);
    const size = view.getUint32(cursor + 4, false);
    if (id === "COMM") {
      const channels = view.getInt16(cursor + 8, false);
      const frames = view.getUint32(cursor + 10, false);
      const bitDepth = view.getInt16(cursor + 14, false);
      const exponent = view.getUint16(cursor + 16, false) - 16383;
      const mantissa = Number(view.getBigUint64(cursor + 18, false) >> 11n) / Math.pow(2, 52);
      const sampleRate = mantissa * Math.pow(2, exponent);
      return { channels, frames, bitDepth, sampleRate: Math.round(sampleRate) };
    }
    cursor += 8 + size + (size % 2);
  }
  return null;
}
