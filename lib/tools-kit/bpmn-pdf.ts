/**
 * BPMN → PDF export. The layout comes from `layoutBpmn`, so the PDF and the SVG
 * preview place every node identically; only the drawing calls differ.
 *
 * pdf-lib is imported dynamically: the tool page stays small for everyone and
 * the ~700 kB library is fetched the first time someone exports a PDF.
 */

import { layoutBpmn, type BpmnNodeKind, type BpmnProcess } from "./bpmn";

const GATEWAYS: BpmnNodeKind[] = [
  "exclusiveGateway",
  "parallelGateway",
  "inclusiveGateway",
  "eventBasedGateway",
];

export async function renderBpmnPdf(process: BpmnProcess): Promise<Uint8Array> {
  const { PDFDocument, StandardFonts, degrees, rgb } = await import("pdf-lib");
  const layout = layoutBpmn(process);
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);

  const pageWidth = Math.max(layout.width, 595);
  const pageHeight = Math.max(layout.height + 40, 420);
  const page = pdf.addPage([pageWidth, pageHeight]);
  const flip = (y: number) => pageHeight - y;

  page.drawText(`BPMN — ${process.name}`, {
    x: 24,
    y: pageHeight - 28,
    size: 12,
    font: bold,
    color: rgb(0.1, 0.1, 0.12),
  });

  // Flows first so the boxes cover the line ends.
  for (const flow of process.flows) {
    const from = layout.boxes.get(flow.from);
    const to = layout.boxes.get(flow.to);
    if (!from || !to) continue;
    const start = { x: from.x + from.w, y: from.y + from.h / 2 };
    const end = { x: to.x, y: to.y + to.h / 2 };
    if (end.x > start.x) {
      const midX = (start.x + end.x) / 2;
      page.drawLine({ start: { x: start.x, y: flip(start.y) }, end: { x: midX, y: flip(start.y) }, thickness: 0.9, color: rgb(0.25, 0.26, 0.3) });
      page.drawLine({ start: { x: midX, y: flip(start.y) }, end: { x: midX, y: flip(end.y) }, thickness: 0.9, color: rgb(0.25, 0.26, 0.3) });
      page.drawLine({ start: { x: midX, y: flip(end.y) }, end: { x: end.x, y: flip(end.y) }, thickness: 0.9, color: rgb(0.25, 0.26, 0.3) });
    } else {
      const bottom = Math.max(from.y + from.h, to.y + to.h) + 26;
      page.drawLine({ start: { x: start.x, y: flip(start.y) }, end: { x: start.x + 18, y: flip(start.y) }, thickness: 0.9, color: rgb(0.25, 0.26, 0.3) });
      page.drawLine({ start: { x: start.x + 18, y: flip(start.y) }, end: { x: start.x + 18, y: flip(bottom) }, thickness: 0.9, color: rgb(0.25, 0.26, 0.3) });
      page.drawLine({ start: { x: start.x + 18, y: flip(bottom) }, end: { x: to.x - 18, y: flip(bottom) }, thickness: 0.9, color: rgb(0.25, 0.26, 0.3) });
      page.drawLine({ start: { x: to.x - 18, y: flip(bottom) }, end: { x: to.x - 18, y: flip(end.y) }, thickness: 0.9, color: rgb(0.25, 0.26, 0.3) });
      page.drawLine({ start: { x: to.x - 18, y: flip(end.y) }, end: { x: end.x, y: flip(end.y) }, thickness: 0.9, color: rgb(0.25, 0.26, 0.3) });
    }
    if (flow.name) {
      page.drawText(flow.name, {
        x: (start.x + end.x) / 2 - 8,
        y: flip((start.y + end.y) / 2) + 4,
        size: 7,
        font,
        color: rgb(0.4, 0.4, 0.45),
      });
    }
  }

  for (const box of layout.boxes.values()) {
    const cy = flip(box.y + box.h / 2);
    const cx = box.x + box.w / 2;
    if (box.kind === "startEvent" || box.kind === "endEvent") {
      const isEnd = box.kind === "endEvent";
      page.drawCircle({
        x: cx,
        y: cy,
        size: box.w / 2,
        borderWidth: isEnd ? 2.2 : 1.2,
        borderColor: isEnd ? rgb(0.72, 0.11, 0.11) : rgb(0.08, 0.5, 0.24),
        color: isEnd ? rgb(0.99, 0.88, 0.88) : rgb(0.86, 0.98, 0.9),
      });
      continue;
    }
    if (GATEWAYS.includes(box.kind)) {
      page.drawRectangle({
        x: box.x + 2,
        y: flip(box.y + box.h) + 2,
        width: box.w - 4,
        height: box.h - 4,
        borderWidth: 1.2,
        borderColor: rgb(0.7, 0.32, 0.05),
        color: rgb(1, 0.98, 0.9),
        rotate: degrees(45),
      });
      page.drawText(box.kind === "parallelGateway" ? "+" : "x", {
        x: cx - 4,
        y: cy - 5,
        size: 11,
        font: bold,
        color: rgb(0.7, 0.32, 0.05),
      });
      continue;
    }
    page.drawRectangle({
      x: box.x,
      y: flip(box.y + box.h),
      width: box.w,
      height: box.h,
      borderWidth: 1,
      borderColor: rgb(0.11, 0.3, 0.85),
      color: rgb(0.94, 0.96, 1),
    });
    const label = box.name.length > 22 ? `${box.name.slice(0, 21)}…` : box.name;
    const textWidth = font.widthOfTextAtSize(label, 8);
    page.drawText(label, {
      x: cx - textWidth / 2,
      y: cy - 3,
      size: 8,
      font,
      color: rgb(0.06, 0.09, 0.16),
    });
  }

  page.drawText(
    `${process.nodes.length} nodes · ${process.flows.length} sequence flows · generated in the browser`,
    { x: 24, y: 18, size: 7.5, font, color: rgb(0.42, 0.45, 0.5) },
  );

  return pdf.save();
}
