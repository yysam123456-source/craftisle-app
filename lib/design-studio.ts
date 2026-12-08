/**
 * Design Studio — CSS generators, color palettes, social size presets,
 * mockup frames and SVG helpers. Covers P1-1/2/3/5 and P2-9/10/11.
 * Pure functions, no dependencies.
 */

export function hslToHex(h: number, s: number, l: number): string {
  s /= 100;
  l /= 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  const toHex = (x: number) => Math.round(255 * x).toString(16).padStart(2, "0");
  return `#${toHex(f(0))}${toHex(f(8))}${toHex(f(4))}`;
}

export interface Palette {
  name: string;
  colors: string[];
}

/** Harmony palettes from a base hue — useful for icon/brand sets. */
export function makePalettes(baseHue: number): Palette[] {
  const schemes: { name: string; hues: number[] }[] = [
    { name: "Analogous", hues: [baseHue - 30, baseHue - 15, baseHue, baseHue + 15, baseHue + 30] },
    { name: "Complementary", hues: [baseHue, baseHue + 180, baseHue + 15, baseHue + 195, baseHue - 15] },
    { name: "Triadic", hues: [baseHue, baseHue + 120, baseHue + 240, baseHue + 20, baseHue + 140] },
    { name: "Tetradic", hues: [baseHue, baseHue + 90, baseHue + 180, baseHue + 270, baseHue + 45] },
  ];
  return schemes.map((s) => ({
    name: s.name,
    colors: s.hues.map((h, i) => hslToHex((h + 360) % 360, 70, 45 + i * 8)),
  }));
}

/** WCAG relative luminance + contrast ratio. */
export function contrastRatio(a: string, b: string): number {
  const lum = (hex: string) => {
    const rgb = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
      .map((c) => c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
    return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
  };
  const l1 = lum(a);
  const l2 = lum(b);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

// CSS generators
export function linearGradient(a: string, b: string, angle: number): string {
  return `linear-gradient(${angle}deg, ${a}, ${b});`;
}

export function radialGradient(inner: string, outer: string): string {
  return `radial-gradient(circle at center, ${inner}, ${outer});`;
}

export function boxShadow(x: number, y: number, blur: number, spread: number, color: string): string {
  return `box-shadow: ${x}px ${y}px ${blur}px ${spread}px ${color};`;
}

export function borderRadius(sizes: [number, number, number, number]): string {
  return `border-radius: ${sizes.join("px ")}px;`;
}

const CLIP_SHAPES: Record<string, string> = {
  circle: "circle(50% at 50% 50%)",
  ellipse: "ellipse(50% 30% at 50% 50%)",
  triangle: "polygon(50% 0%, 0% 100%, 100% 100%)",
  hexagon: "polygon(25% 0%, 75% 0%, 100% 50%, 75% 100%, 25% 100%, 0% 50%)",
  diamond: "polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%)",
  parallelogram: "polygon(25% 0%, 100% 0%, 75% 100%, 0% 100%)",
  "star-5": "polygon(50% 0%, 61% 35%, 98% 35%, 68% 57%, 79% 91%, 50% 70%, 21% 91%, 32% 57%, 2% 35%, 39% 35%)",
};

export function clipPath(shape: string): string {
  return `clip-path: ${CLIP_SHAPES[shape] || CLIP_SHAPES.circle};`;
}
export const CLIP_SHAPE_NAMES = Object.keys(CLIP_SHAPES);

// Social size presets
export const SOCIAL_SIZES: Record<string, { w: number; h: number; note: string }> = {
  "Open Graph": { w: 1200, h: 630, note: "Link preview cards" },
  "X / Twitter post": { w: 1200, h: 675, note: "16:9 in-stream image" },
  "Instagram post": { w: 1080, h: 1080, note: "1:1 square" },
  "Instagram story": { w: 1080, h: 1920, note: "9:16 vertical" },
  "YouTube thumbnail": { w: 1280, h: 720, note: "16:9 cover" },
  "LinkedIn banner": { w: 1584, h: 396, note: "Personal/company banner" },
  "Facebook cover": { w: 1640, h: 924, note: "Page cover" },
  "App icon (iOS)": { w: 1024, h: 1024, note: "AppStore icon source" },
  "Favicon": { w: 512, h: 512, note: "Source for favicon generation" },
};

// Mockup frames — return HTML/CSS snippet that wraps an image.
export const MOCKUP_FRAMES: Record<string, { label: string; css: string }> = {
  browser: {
    label: "Browser window",
    css: ".mock{border:1px solid #d4d4d8;border-radius:12px;overflow:hidden;box-shadow:0 20px 40px rgba(0,0,0,.15)} .mock-bar{height:36px;background:#f4f4f5;display:flex;align-items:center;gap:6px;padding:0 12px} .mock-dot{width:10px;height:10px;border-radius:50%;background:#f87171}",
  },
  phone: {
    label: "Phone",
    css: ".mock{border:10px solid #18181b;border-radius:40px;overflow:hidden;box-shadow:0 20px 40px rgba(0,0,0,.25)} .mock-notch{height:20px;background:#18181b}",
  },
  tablet: {
    label: "Tablet",
    css: ".mock{border:14px solid #27272a;border-radius:24px;overflow:hidden;box-shadow:0 20px 40px rgba(0,0,0,.2)} .mock-notch{height:18px;background:#27272a}",
  },
  browserDark: {
    label: "Dark browser",
    css: ".mock{border:1px solid #3f3f46;border-radius:12px;overflow:hidden;background:#18181b;box-shadow:0 20px 40px rgba(0,0,0,.4)} .mock-bar{height:36px;background:#27272a;display:flex;align-items:center;gap:6px;padding:0 12px} .mock-dot{width:10px;height:10px;border-radius:50%;background:#f87171}",
  },
};

export function mockupHtml(frame: string, imageSrc: string): string {
  return `<div class="mock">\n  <div class="mock-bar"><span class="mock-dot"></span><span class="mock-dot"></span><span class="mock-dot"></span></div>\n  <img src="${imageSrc || "your-image.png"}" alt="screenshot" style="width:100%;display:block"/>\n</div>`;
}

/** SVG placeholders / app-icon source generator. */
export function generateSvg(kind: string, size: number, color: string, label: string): string {
  const half = size / 2;
  const esc = label.replace(/[<>&"]/g, "");
  switch (kind) {
    case "rounded-square":
      return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"><rect width="${size}" height="${size}" rx="${size * 0.22}" fill="${color}"/><text x="50%" y="54%" text-anchor="middle" dominant-baseline="middle" font-size="${size * 0.4}" fill="#fff">${esc.slice(0, 2).toUpperCase()}</text></svg>`;
    case "circle":
      return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"><circle cx="${half}" cy="${half}" r="${half}" fill="${color}"/><text x="50%" y="54%" text-anchor="middle" dominant-baseline="middle" font-size="${size * 0.4}" fill="#fff">${esc.slice(0, 2).toUpperCase()}</text></svg>`;
    case "gradient":
      return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${color}"/><stop offset="1" stop-color="#ffffff"/></linearGradient></defs><rect width="${size}" height="${size}" rx="${size * 0.18}" fill="url(#g)"/><text x="50%" y="54%" text-anchor="middle" dominant-baseline="middle" font-size="${size * 0.36}" fill="#18181b">${esc.slice(0, 2).toUpperCase()}</text></svg>`;
    default:
      return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"><rect width="${size}" height="${size}" fill="${color}"/></svg>`;
  }
}
