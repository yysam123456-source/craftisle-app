/**
 * Tuck-end box dieline — the carton every mailer folds from one flat sheet.
 *
 * The net is built from the box dimensions rather than scaled from a template:
 * a 200 × 150 × 80 mm box and a 60 × 40 × 20 mm box differ in the depth of the
 * tuck flaps too, and a fixed template gets the small sizes wrong.
 *
 * All dimensions are millimetres on the outside of the finished box.
 */

import { escapeXml, svgDoc } from "./svg-chart";

export interface BoxSpec {
  /** Length: the horizontal axis of the front panel. */
  length: number;
  /** Width/depth: how far the box sticks out. */
  width: number;
  /** Height. */
  height: number;
  /** Glue tab width. */
  glue?: number;
  /** Depth of the tuck-in flap on the top and bottom panels. */
  tuck?: number;
  /** Gap between panels in the drawing, in millimetres of paper. */
  bleed?: number;
}

export interface DielinePanel {
  x: number;
  y: number;
  width: number;
  height: number;
  /** Panel role, used for the printed label. */
  role: string;
}

export interface DielineResult {
  svg: string;
  /** Finished box dimensions echoed back for the label. */
  summary: string;
  panels: DielinePanel[];
  /** Millimetres of flat sheet needed (before printer margins). */
  sheet: { width: number; height: number };
}

const MM = 72 / 25.4;

/**
 * The net: four body panels in a row (front, side, back, side), with a lid and a
 * base attached to the front. Tuck flaps sit on the lid and base only — the
 * detail that makes the result a carton rather than a tube.
 */
export function tuckEndDieline(spec: BoxSpec): DielineResult {
  const glue = spec.glue ?? 12;
  const tuck = spec.tuck ?? Math.max(8, Math.min(20, spec.width * 0.25));
  const bleed = spec.bleed ?? 3;
  const { length: L, width: W, height: H } = spec;
  if (!(L > 0 && W > 0 && H > 0)) throw new Error("所有尺寸必须大于 0");

  // Column layout: glue tab, front, side, back, side.
  const cols = [
    { width: glue, role: "涂胶口" },
    { width: L, role: "正面" },
    { width: W, role: "侧面" },
    { width: L, role: "背面" },
    { width: W, role: "侧面" },
  ];
  // Row layout: lid, tuck, body, base, tuck.
  const rows = [
    { height: W, role: "盒盖" },
    { height: W, role: "盖插舌" },
    { height: H, role: "盒身" },
    { height: W, role: "盒底" },
    { height: W, role: "底插舌" },
  ];

  const totalW = cols.reduce((sum, c) => sum + c.width, 0);
  const totalH = rows.reduce((sum, r) => sum + r.height, 0);
  const pad = 10;
  void bleed;

  const parts: string[] = [];
  // Cut outline of the four body columns plus the lid/base on the front column.
  const x0 = pad;
  const y0 = pad;
  const colX: number[] = [x0];
  cols.forEach((c, i) => colX.push(colX[i] + c.width));
  const rowY: number[] = [y0];
  rows.forEach((r, i) => rowY.push(rowY[i] + r.height));

  const bodyTop = rowY[2];
  const bodyBottom = rowY[3];

  // Body: one outline across the four panels, with the glue tab as a separate
  // shape so the fold order reads correctly on paper.
  const bodyLeft = colX[1];
  const bodyRight = colX[5];
  parts.push(
    `<path d="M ${bodyLeft} ${bodyTop} H ${bodyRight} V ${bodyBottom} H ${bodyLeft} Z" fill="none" stroke="#111827" stroke-width="0.8"/>`
  );
  // Glue tab: a trapezoid so it does not collide with the base when folded.
  parts.push(
    `<path d="M ${colX[1]} ${bodyTop} H ${bodyLeft - glue * 0.4} L ${bodyLeft - glue * 0.4} ${
      bodyBottom - glue
    } L ${colX[1]} ${bodyBottom} Z" fill="none" stroke="#111827" stroke-width="0.8" stroke-dasharray="4 2"/>`
  );

  const frontLeft = colX[1];
  const frontRight = colX[2];
  const lidTop = rowY[0];
  const tuckTop = rowY[1];

  // Lid attached to the front panel, with a tuck flap above it.
  parts.push(
    `<path d="M ${frontLeft} ${bodyTop} V ${lidTop} H ${frontRight} V ${bodyTop}" fill="none" stroke="#111827" stroke-width="0.8"/>`
  );
  parts.push(
    `<path d="M ${frontLeft + (frontRight - frontLeft) * 0.08} ${lidTop} V ${tuckTop} H ${
      frontRight - (frontRight - frontLeft) * 0.08
    } V ${lidTop}" fill="none" stroke="#111827" stroke-width="0.8"/>`
  );

  // Base attached to the back panel, mirrored.
  const backLeft = colX[3];
  const backRight = colX[4];
  const baseBottom = rowY[4];
  parts.push(
    `<path d="M ${backLeft} ${bodyBottom} V ${baseBottom} H ${backRight} V ${bodyBottom}" fill="none" stroke="#111827" stroke-width="0.8"/>`
  );
  parts.push(
    `<path d="M ${backLeft + (backRight - backLeft) * 0.08} ${baseBottom} V ${rowY[5]} H ${
      backRight - (backRight - backLeft) * 0.08
    } V ${baseBottom}" fill="none" stroke="#111827" stroke-width="0.8"/>`
  );

  // Fold lines inside the body.
  for (const x of [colX[2], colX[3], colX[4]]) {
    parts.push(
      `<line x1="${x}" y1="${bodyTop}" x2="${x}" y2="${bodyBottom}" stroke="#2563eb" stroke-width="0.5" stroke-dasharray="3 3"/>`
    );
  }
  parts.push(
    `<line x1="${bodyLeft}" y1="${bodyTop}" x2="${bodyRight}" y2="${bodyTop}" stroke="#2563eb" stroke-width="0.5" stroke-dasharray="3 3"/>`
  );
  parts.push(
    `<line x1="${bodyLeft}" y1="${bodyBottom}" x2="${bodyRight}" y2="${bodyBottom}" stroke="#2563eb" stroke-width="0.5" stroke-dasharray="3 3"/>`
  );

  const panels: DielinePanel[] = [
    { x: frontLeft, y: bodyTop, width: L, height: H, role: "正面" },
    { x: colX[2], y: bodyTop, width: W, height: H, role: "侧面" },
    { x: backLeft, y: bodyTop, width: L, height: H, role: "背面" },
    { x: colX[4], y: bodyTop, width: W, height: H, role: "侧面" },
    { x: frontLeft, y: lidTop, width: L, height: W, role: "盒盖" },
    { x: backLeft, y: bodyBottom, width: L, height: W, role: "盒底" },
  ];

  const label = `${L} × ${W} × ${H} mm · 涂胶 ${glue} mm · 插舌 ${tuck} mm`;
  for (const panel of panels) {
    parts.push(
      `<text x="${(panel.x + 4).toFixed(1)}" y="${(panel.y + 12).toFixed(1)}" font-size="6" fill="#6b7280">${escapeXml(
        panel.role
      )}</text>`
    );
  }
  parts.push(
    `<text x="${pad}" y="${(pad + totalH + 8).toFixed(1)}" font-size="7" fill="#374151">${escapeXml(label)}</text>`
  );

  const sheet = { width: totalW + pad * 2, height: totalH + pad * 2 + 14 };
  return {
    svg: svgDoc(parts.join(""), {
      width: Math.max(sheet.width, 200) * MM,
      height: Math.max(sheet.height, 150) * MM,
      title: "Tuck-end box dieline",
    }),
    summary: label,
    panels,
    sheet: { width: totalW, height: totalH },
  };
}
