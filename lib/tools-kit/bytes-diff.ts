/**
 * Byte-level comparison for two files: which ranges differ, where the first
 * mismatch sits, and how the sizes line up.
 */

export type ByteRange = { start: number; length: number; left: string; right: string };

export type ByteDiff = {
  identical: boolean;
  leftSize: number;
  rightSize: number;
  firstDiff: number | null;
  differingBytes: number;
  ranges: ByteRange[];
  note: string;
};

const hex = (bytes: Uint8Array, start: number, end: number): string =>
  [...bytes.subarray(start, end)].map((byte) => byte.toString(16).padStart(2, "0")).join(" ");

/**
 * Compare two byte arrays. Differences closer than `gap` bytes are reported as
 * one range, because a single edited string usually touches a short run.
 */
export function diffBytes(left: Uint8Array, right: Uint8Array, gap = 8, maxRanges = 200): ByteDiff {
  const shared = Math.min(left.length, right.length);
  let firstDiff: number | null = null;
  let differingBytes = 0;
  const flags = new Uint8Array(shared);
  for (let index = 0; index < shared; index += 1) {
    if (left[index] !== right[index]) {
      flags[index] = 1;
      differingBytes += 1;
      if (firstDiff === null) firstDiff = index;
    }
  }

  const ranges: ByteRange[] = [];
  let index = 0;
  while (index < shared && ranges.length < maxRanges) {
    if (!flags[index]) {
      index += 1;
      continue;
    }
    const start = index;
    let last = index;
    let cursor = index;
    while (cursor < shared) {
      if (flags[cursor]) {
        last = cursor;
        cursor += 1;
        continue;
      }
      let probe = cursor;
      while (probe < shared && !flags[probe] && probe - last <= gap) probe += 1;
      if (probe < shared && flags[probe]) cursor = probe;
      else break;
    }
    const end = last + 1;
    ranges.push({ start, length: end - start, left: hex(left, start, end), right: hex(right, start, end) });
    index = end;
  }

  const tailLeft = left.length > shared ? hex(left, shared, Math.min(left.length, shared + 32)) : "";
  const tailRight = right.length > shared ? hex(right, shared, Math.min(right.length, shared + 32)) : "";
  if (left.length !== right.length && ranges.length < maxRanges) {
    ranges.push({
      start: shared,
      length: Math.abs(left.length - right.length),
      left: tailLeft || "（文件到此结束）",
      right: tailRight || "（文件到此结束）",
    });
  }

  let note: string;
  if (left.length === right.length && differingBytes === 0) note = "两个文件逐字节相同。";
  else if (left.length === right.length) note = `大小相同（${left.length} 字节），有 ${differingBytes} 个字节不同。`;
  else note = `大小不同：左 ${left.length} 字节，右 ${right.length} 字节，共同部分有 ${differingBytes} 个字节不同。`;

  return {
    identical: left.length === right.length && differingBytes === 0,
    leftSize: left.length,
    rightSize: right.length,
    firstDiff,
    differingBytes,
    ranges,
    note,
  };
}

/** Printable guess for a run of bytes, used in the report next to the hex. */
export function asciiOf(hexText: string): string {
  const bytes = hexText.trim().split(/\s+/).filter(Boolean).map((pair) => parseInt(pair, 16));
  return bytes.map((byte) => (byte >= 32 && byte < 127 ? String.fromCharCode(byte) : "·")).join("");
}
