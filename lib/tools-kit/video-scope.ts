/**
 * Frame-level video measurements: waveform, vectorscope and mosaic redaction.
 *
 * Everything works on plain RGBA buffers so the maths can be tested without a
 * canvas or a decoder.
 */

export type Rgba = { data: Uint8ClampedArray; width: number; height: number };

export type ScopeResult = {
  /** 256 luma values per column bucket. */
  waveform: { columns: number; histogram: Float32Array };
  /** U and V scatter, 64 x 64 grid of hits. */
  vectorscope: { size: number; grid: Float32Array; maxUv: number };
  luma: { min: number; max: number; average: number; clipping: number };
  chroma: { saturationAverage: number };
};

function bucket(value: number, count: number, max: number): number {
  const scaled = Math.floor((value / max) * count);
  return Math.min(count - 1, Math.max(0, scaled));
}

export function analyzeRgba(image: Rgba, options: { columns?: number; sample?: number } = {}): ScopeResult {
  const { data, width, height } = image;
  const columns = Math.max(8, Math.min(512, options.columns ?? 128));
  const sample = Math.max(1, options.sample ?? 1);
  const waveform = new Float32Array(columns * 256);
  const scopeSize = 64;
  const grid = new Float32Array(scopeSize * scopeSize);
  let min = 255;
  let max = 0;
  let sum = 0;
  let count = 0;
  let clipped = 0;
  let saturation = 0;

  for (let y = 0; y < height; y += sample) {
    for (let x = 0; x < width; x += sample) {
      const at = (y * width + x) * 4;
      const r = data[at] / 255;
      const g = data[at + 1] / 255;
      const b = data[at + 2] / 255;
      const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      const column = Math.min(columns - 1, Math.floor((x / width) * columns));
      waveform[column * 256 + bucket(luma * 255, 256, 255)] += 1;

      // BT.601 U/V keep the scope in familiar territory.
      const u = -0.14713 * r - 0.28886 * g + 0.436 * b;
      const v = 0.615 * r - 0.51499 * g - 0.10001 * b;
      const ux = bucket(u + 0.5, scopeSize, 1);
      const vy = bucket(v + 0.5, scopeSize, 1);
      grid[vy * scopeSize + ux] += 1;

      const value = luma * 255;
      if (value < min) min = value;
      if (value > max) max = value;
      if (value >= 254 || value <= 1) clipped += 1;
      sum += value;
      saturation += Math.hypot(u, v);
      count += 1;
    }
  }

  return {
    waveform: { columns, histogram: waveform },
    vectorscope: { size: scopeSize, grid, maxUv: 0.5 },
    luma: {
      min: count ? min : 0,
      max: count ? max : 0,
      average: count ? sum / count : 0,
      clipping: count ? clipped / count : 0,
    },
    chroma: { saturationAverage: count ? saturation / count : 0 },
  };
}

/** Replace each block with its average colour — the redaction look, done properly. */
export function pixelateRgba(image: Rgba, blockSize: number): Rgba {
  const { data, width, height } = image;
  const block = Math.max(2, Math.floor(blockSize));
  const output = new Uint8ClampedArray(data.length);
  for (let y = 0; y < height; y += block) {
    for (let x = 0; x < width; x += block) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      let n = 0;
      const endX = Math.min(width, x + block);
      const endY = Math.min(height, y + block);
      for (let sy = y; sy < endY; sy += 1) {
        for (let sx = x; sx < endX; sx += 1) {
          const at = (sy * width + sx) * 4;
          r += data[at];
          g += data[at + 1];
          b += data[at + 2];
          a += data[at + 3];
          n += 1;
        }
      }
      if (!n) continue;
      const value = [Math.round(r / n), Math.round(g / n), Math.round(b / n), Math.round(a / n)];
      for (let sy = y; sy < endY; sy += 1) {
        for (let sx = x; sx < endX; sx += 1) {
          const at = (sy * width + sx) * 4;
          output[at] = value[0];
          output[at + 1] = value[1];
          output[at + 2] = value[2];
          output[at + 3] = value[3];
        }
      }
    }
  }
  return { data: output, width, height };
}
