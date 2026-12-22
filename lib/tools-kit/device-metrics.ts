/**
 * B11 device kits — pure geometry and sampling maths for the seven device /
 * display tools (screen PPI, refresh rate, mouse polling, multitouch summary,
 * on-screen ruler, gamepad state).
 *
 * No DOM access: every function takes plain numbers or plain objects so the
 * same code can be unit-tested in node and called from a React effect.
 */

export type ScreenMetrics = {
  /** Pixels per inch along the diagonal. */
  ppi: number;
  /** Distance between pixel centres, in millimetres. */
  dotPitchMm: number;
  /** Physical width and height in centimetres. */
  widthCm: number;
  heightCm: number;
  /** Diagonal length in centimetres. */
  diagonalCm: number;
  /** Aspect ratio reduced to the smallest integers, e.g. "16:9". */
  aspect: string;
  /** Pixel count in megapixels. */
  megapixels: number;
};

function gcd(a: number, b: number): number {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x || 1;
}

const round = (value: number, digits = 2) => {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
};

/**
 * Physical metrics from a resolution and a diagonal.
 * Returns `null` when any input is not a positive finite number, so the UI can
 * show "enter the diagonal" instead of printing NaN.
 */
export function screenMetrics(
  widthPx: number,
  heightPx: number,
  diagonalIn: number
): ScreenMetrics | null {
  if (![widthPx, heightPx, diagonalIn].every((n) => Number.isFinite(n) && n > 0)) return null;
  const diagonalPx = Math.hypot(widthPx, heightPx);
  const ppi = diagonalPx / diagonalIn;
  const divisor = gcd(widthPx, heightPx);
  return {
    ppi: round(ppi, 1),
    dotPitchMm: round(25.4 / ppi, 4),
    widthCm: round((widthPx / ppi) * 2.54, 2),
    heightCm: round((heightPx / ppi) * 2.54, 2),
    diagonalCm: round(diagonalIn * 2.54, 2),
    aspect: `${Math.round(widthPx / divisor)}:${Math.round(heightPx / divisor)}`,
    megapixels: round((widthPx * heightPx) / 1_000_000, 2),
  };
}

export type RefreshStats = {
  /** Frames per second, from the median frame interval. */
  fps: number;
  /** Median interval in milliseconds. */
  medianFrameMs: number;
  /** Mean absolute deviation of the interval, in milliseconds. */
  jitterMs: number;
  /** Longest interval in milliseconds. */
  worstFrameMs: number;
  /** Frames that took roughly 1.5× the median or longer. */
  dropped: number;
  /** The nearest standard refresh rate within 5%, or `null`. */
  matchedTier: number | null;
  /** Number of intervals used. */
  samples: number;
};

const REFRESH_TIERS = [24, 30, 48, 50, 60, 75, 90, 100, 120, 144, 165, 180, 240, 360];

/** Median of a numeric list; `0` for an empty list. */
export function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/**
 * Refresh-rate statistics from raw frame intervals (milliseconds).
 * Intervals shorter than 1 ms are discarded: they are timer artefacts on
 * high-frequency displays, not real frames.
 */
export function refreshStats(frameTimes: number[]): RefreshStats | null {
  const clean = frameTimes.filter((t) => Number.isFinite(t) && t >= 1 && t <= 1000);
  if (clean.length < 3) return null;
  const med = median(clean);
  const fps = 1000 / med;
  const jitter = clean.reduce((sum, t) => sum + Math.abs(t - med), 0) / clean.length;
  const worst = Math.max(...clean);
  const dropped = clean.filter((t) => t >= med * 1.5).length;
  const matched = REFRESH_TIERS.find((tier) => Math.abs(fps - tier) / tier <= 0.05) ?? null;
  return {
    fps: round(fps, 1),
    medianFrameMs: round(med, 2),
    jitterMs: round(jitter, 2),
    worstFrameMs: round(worst, 2),
    dropped,
    matchedTier: matched,
    samples: clean.length,
  };
}

export type PollingStats = {
  hz: number;
  medianMs: number;
  jitterMs: number;
  /** Movement events that arrived less than 1 ms after the previous one. */
  batched: number;
  samples: number;
};

/**
 * Mouse report rate from the intervals between `mousemove` events.
 * These are the intervals while the pointer is actually moving, so a slow
 * drag reports a low rate: the page asks for at least a second of motion.
 */
export function pollingStats(intervalsMs: number[]): PollingStats | null {
  const clean = intervalsMs.filter((t) => Number.isFinite(t) && t >= 0 && t < 100);
  if (clean.length < 10) return null;
  const real = clean.filter((t) => t >= 1);
  if (real.length < 5) return null;
  const med = median(real);
  const jitter = real.reduce((sum, t) => sum + Math.abs(t - med), 0) / real.length;
  return {
    hz: round(1000 / med, 0),
    medianMs: round(med, 3),
    jitterMs: round(jitter, 3),
    batched: clean.length - real.length,
    samples: real.length,
  };
}

export type TouchPoint = { x: number; y: number };
export type TouchSummary = {
  count: number;
  /** Closest pair distance in pixels, or `null` for fewer than two touches. */
  closestPx: number | null;
  /** Bounding box in pixels, `null` for no touches. */
  box: { width: number; height: number } | null;
};

/** Summarise the live touch set; used by the multitouch grid readout. */
export function touchSummary(points: TouchPoint[]): TouchSummary {
  if (points.length === 0) return { count: 0, closestPx: null, box: null };
  let closest = Infinity;
  for (let i = 0; i < points.length; i += 1) {
    for (let j = i + 1; j < points.length; j += 1) {
      closest = Math.min(closest, Math.hypot(points[i].x - points[j].x, points[i].y - points[j].y));
    }
  }
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  return {
    count: points.length,
    closestPx: Number.isFinite(closest) ? round(closest, 1) : null,
    box: {
      width: round(Math.max(...xs) - Math.min(...xs), 1),
      height: round(Math.max(...ys) - Math.min(...ys), 1),
    },
  };
}

export type RulerScale = {
  /** Device-independent pixels per millimetre. */
  pxPerMm: number;
  pxPerCm: number;
  /** Physical millimetres represented by one CSS pixel. */
  mmPerPx: number;
};

/**
 * Calibrate the on-screen ruler from a known object.
 * `knownMm` is the real length of the object (a bank card is 85.6 mm wide) and
 * `measuredPx` is the width the user matched on screen.
 */
export function rulerScale(knownMm: number, measuredPx: number): RulerScale | null {
  if (!(knownMm > 0) || !(measuredPx > 0)) return null;
  const pxPerMm = measuredPx / knownMm;
  return {
    pxPerMm: round(pxPerMm, 4),
    pxPerCm: round(pxPerMm * 10, 3),
    mmPerPx: round(1 / pxPerMm, 4),
  };
}

/** True when two calibration measurements disagree by more than 2%. */
export function calibrationDrift(a: RulerScale, b: RulerScale): number {
  if (!a.pxPerMm || !b.pxPerMm) return 0;
  return round(Math.abs(a.pxPerMm - b.pxPerMm) / a.pxPerMm, 4);
}

export type GamepadSummary = {
  id: string;
  mapping: string;
  connected: boolean;
  /** Indices of buttons currently reporting pressed. */
  pressed: number[];
  /** Buttons whose analog value is above the deadzone. */
  analog: { index: number; value: number }[];
  /** Axes that rest away from zero, which means the stick is drifting. */
  driftingAxes: { index: number; value: number }[];
  /** Number of buttons reported, including analog triggers. */
  buttonCount: number;
};

export type GamepadLike = {
  id: string;
  mapping?: string;
  connected?: boolean;
  buttons: readonly { pressed: boolean; value: number }[];
  axes: readonly number[];
};

export const STICK_DEADZONE = 0.08;

/**
 * Reduce a Gamepad snapshot to what the tester shows: pressed buttons, analog
 * values above the deadzone, and axes that do not rest at zero.
 */
export function gamepadSummary(pad: GamepadLike): GamepadSummary {
  const pressed: number[] = [];
  const analog: { index: number; value: number }[] = [];
  pad.buttons.forEach((button, index) => {
    if (button.pressed) pressed.push(index);
    if (button.value > STICK_DEADZONE) analog.push({ index, value: round(button.value, 3) });
  });
  const driftingAxes = pad.axes
    .map((value, index) => ({ index, value: round(value, 3) }))
    .filter((axis) => Math.abs(axis.value) > STICK_DEADZONE);
  return {
    id: pad.id || "Unnamed controller",
    mapping: pad.mapping || "non-standard",
    connected: pad.connected !== false,
    pressed,
    analog,
    driftingAxes,
    buttonCount: pad.buttons.length,
  };
}

/** Human label for an axis index on a standard-mapping gamepad. */
export function axisLabel(index: number): string {
  return ["Left stick X", "Left stick Y", "Right stick X", "Right stick Y"][index] ?? `Axis ${index}`;
}

/** Human label for a button index on a standard-mapping gamepad. */
export function buttonLabel(index: number): string {
  return (
    [
      "A / Cross",
      "B / Circle",
      "X / Square",
      "Y / Triangle",
      "LB",
      "RB",
      "LT",
      "RT",
      "Back",
      "Start",
      "Left stick",
      "Right stick",
      "D-pad up",
      "D-pad down",
      "D-pad left",
      "D-pad right",
      "Guide",
    ][index] ?? `Button ${index}`
  );
}
