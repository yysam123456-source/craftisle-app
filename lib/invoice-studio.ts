/**
 * Invoice Studio — 9 business document templates exported to PDF locally.
 * Covers P1-4 (invoice/receipt/quote/purchase-order/credit-note/proforma/
 * expense-report/packing-slip/bill).
 *
 * Uses pdf-lib already in the project. Documents are plain, professional
 * layouts — no hidden metadata, no watermark, no upload.
 */

export const DOC_TYPES = [
  { id: "invoice", label: "Invoice", heading: "INVOICE" },
  { id: "receipt", label: "Receipt", heading: "RECEIPT" },
  { id: "quote", label: "Quote / Estimate", heading: "QUOTATION" },
  { id: "purchase-order", label: "Purchase order", heading: "PURCHASE ORDER" },
  { id: "credit-note", label: "Credit note", heading: "CREDIT NOTE" },
  { id: "proforma", label: "Pro forma invoice", heading: "PRO FORMA INVOICE" },
  { id: "expense-report", label: "Expense report", heading: "EXPENSE REPORT" },
  { id: "packing-slip", label: "Packing slip", heading: "PACKING SLIP" },
  { id: "bill", label: "Bill", heading: "BILL" },
] as const;

export type DocTypeId = (typeof DOC_TYPES)[number]["id"];

export interface LineItem {
  description: string;
  qty: number;
  unitPrice: number;
}

export interface DocumentData {
  type: DocTypeId;
  number: string;
  date: string;
  dueDate: string;
  from: string;
  to: string;
  currency: string;
  taxPct: number;
  notes: string;
  items: LineItem[];
}

export interface Totals {
  subtotal: number;
  tax: number;
  total: number;
}

export function computeTotals(items: LineItem[], taxPct: number): Totals {
  const subtotal = items.reduce((n, i) => n + (Number(i.qty) || 0) * (Number(i.unitPrice) || 0), 0);
  const tax = subtotal * (Number(taxPct) || 0) / 100;
  return { subtotal, tax, total: subtotal + tax };
}

export function defaultDocument(type: DocTypeId = "invoice"): DocumentData {
  const d = new Date().toISOString().slice(0, 10);
  return {
    type,
    number: `${type.toUpperCase().slice(0, 3)}-${new Date().getFullYear()}-0001`,
    date: d,
    dueDate: d,
    from: "Your Company\n123 Business Street\nCity, State 12345\nemail@example.com",
    to: "Client Name\nClient Address\nCity, State 12345",
    currency: "USD",
    taxPct: 0,
    notes: "",
    items: [{ description: "Service / product description", qty: 1, unitPrice: 0 }],
  };
}

/** Lay out the document on A4 and return a PDF byte array. */
export async function renderDocumentPdf(data: DocumentData): Promise<Uint8Array> {
  const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib");
  const doc = await PDFDocument.create();
  const page = doc.addPage([595.28, 841.89]); // A4 points
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const ink = rgb(0.12, 0.14, 0.18);
  const muted = rgb(0.42, 0.45, 0.5);
  const accent = rgb(0.16, 0.35, 0.68);
  const line = rgb(0.85, 0.87, 0.9);
  const { width, height } = page.getSize();
  const margin = 48;
  let y = height - margin;

  const typeDef = DOC_TYPES.find((t) => t.id === data.type) || DOC_TYPES[0];
  const totals = computeTotals(data.items, data.taxPct);

  // Accent bar + heading
  page.drawRectangle({ x: 0, y: height - 8, width, height: 8, color: accent });
  page.drawText(typeDef.heading, { x: margin, y, size: 26, font: bold, color: ink });
  y -= 14;
  page.drawText(`${data.number || "—"}`, { x: margin, y, size: 10, font: regular, color: muted });
  const dateStr = `Date: ${data.date || "—"}${data.dueDate && data.dueDate !== data.date ? `   Due: ${data.dueDate}` : ""}`;
  page.drawText(dateStr, { x: width - margin - regular.widthOfTextAtSize(dateStr, 9), y, size: 9, font: regular, color: muted });
  y -= 34;

  // Parties
  const drawBlock = (title: string, body: string, x: number) => {
    page.drawText(title, { x, y, size: 9, font: bold, color: accent });
    let by = y - 15;
    for (const raw of (body || "").split(/\r?\n/)) {
      const text = raw.trim();
      if (!text) continue;
      page.drawText(text.slice(0, 70), { x, y: by, size: 10, font: regular, color: ink });
      by -= 14;
    }
  };
  drawBlock("FROM", data.from, margin);
  drawBlock("BILL TO", data.to, width / 2 + 12);
  y -= 86;

  // Table header
  page.drawRectangle({ x: margin, y: y - 6, width: width - margin * 2, height: 24, color: rgb(0.95, 0.96, 0.98) });
  page.drawText("DESCRIPTION", { x: margin + 8, y: y + 2, size: 8, font: bold, color: ink });
  page.drawText("QTY", { x: width - margin - 190, y: y + 2, size: 8, font: bold, color: ink });
  page.drawText("UNIT PRICE", { x: width - margin - 140, y: y + 2, size: 8, font: bold, color: ink });
  page.drawText("AMOUNT", { x: width - margin - 68, y: y + 2, size: 8, font: bold, color: ink });
  y -= 26;

  const money = (n: number) => `${data.currency || "USD"} ${n.toFixed(2)}`;
  for (const item of data.items) {
    if (y < 180) break; // avoid overflowing the totals area
    const qty = Number(item.qty) || 0;
    const price = Number(item.unitPrice) || 0;
    const amount = qty * price;
    page.drawText((item.description || "—").slice(0, 58), { x: margin + 8, y, size: 9, font: regular, color: ink });
    page.drawText(String(qty), { x: width - margin - 190, y, size: 9, font: regular, color: ink });
    page.drawText(price.toFixed(2), { x: width - margin - 140, y, size: 9, font: regular, color: ink });
    page.drawText(amount.toFixed(2), { x: width - margin - 68, y, size: 9, font: regular, color: ink });
    page.drawLine({ start: { x: margin, y: y - 7 }, end: { x: width - margin, y: y - 7 }, thickness: 0.4, color: line });
    y -= 22;
  }

  // Totals
  y -= 16;
  const totalsX = width - margin - 200;
  const row = (label: string, value: string, strong = false) => {
    page.drawText(label, { x: totalsX, y, size: strong ? 11 : 9, font: strong ? bold : regular, color: ink });
    page.drawText(value, { x: width - margin - regular.widthOfTextAtSize(value, strong ? 11 : 9), y, size: strong ? 11 : 9, font: strong ? bold : regular, color: ink });
    y -= 18;
  };
  row("Subtotal", money(totals.subtotal));
  if (data.taxPct) row(`Tax (${data.taxPct}%)`, money(totals.tax));
  row("Total", money(totals.total), true);

  // Notes + footer
  if (data.notes) {
    y -= 24;
    page.drawText("NOTES", { x: margin, y, size: 8, font: bold, color: accent });
    y -= 15;
    for (const raw of data.notes.split(/\r?\n/).slice(0, 6)) {
      page.drawText(raw.slice(0, 95), { x: margin, y, size: 9, font: regular, color: ink });
      y -= 13;
    }
  }
  page.drawLine({ start: { x: margin, y: 56 }, end: { x: width - margin, y: 56 }, thickness: 0.5, color: line });
  page.drawText("Generated locally with Craftisle — no data was uploaded.", { x: margin, y: 40, size: 8, font: regular, color: muted });

  return doc.save();
}

export function downloadDocumentPdf(bytes: Uint8Array, data: DocumentData): void {
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: "application/pdf" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `${data.type}-${data.number || "document"}.pdf`.replace(/[^\w.-]+/g, "_");
  a.click();
  URL.revokeObjectURL(url);
}
