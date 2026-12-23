/**
 * Build and read fillable PDF forms.
 *
 * The field list is typed, not clicked: a label per line with a kind, which is
 * faster than dragging boxes and keeps the field names sane. Values are read
 * back the same way, because "what is in this form" is the other half of the job.
 */

import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

export type FieldKind = "text" | "checkbox" | "choice";

export interface FieldSpec {
  label: string;
  kind: FieldKind;
  /** Choices for a dropdown, split on "/". */
  options: string[];
}

/**
 * Parse lines like:
 *   姓名 | text
 *   同意条款 | checkbox
 *   部门 | choice | 技术/销售/财务
 * A bare label means a text field, and `#` starts a comment.
 */
export function parseFieldSpec(input: string): FieldSpec[] {
  const specs: FieldSpec[] = [];
  const seen = new Set<string>();

  for (const rawLine of input.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (line === "" || line.startsWith("#")) continue;
    const parts = line.split("|").map((part) => part.trim());
    const label = parts[0];
    if (!label) continue;
    if (seen.has(label)) throw new Error(`字段名重复：「${label}」。字段名同时是表单里的键，必须唯一。`);
    seen.add(label);

    const kindToken = (parts[1] ?? "text").toLowerCase();
    const kind: FieldKind = kindToken === "checkbox" ? "checkbox" : kindToken === "choice" || kindToken === "select" ? "choice" : "text";
    const options = kind === "choice" ? (parts[2] ?? "").split(/[/／]/).map((option) => option.trim()).filter(Boolean) : [];
    if (kind === "choice" && options.length === 0) {
      throw new Error(`「${label}」是下拉字段，但没有给出选项：写成「${label} | choice | 选项A/选项B」。`);
    }
    specs.push({ label, kind, options });
  }

  if (specs.length === 0) throw new Error("没有解析到任何字段，每行写「标签 | text」这样的格式。");
  return specs;
}

export interface BuildFormOptions {
  title?: string;
  instructions?: string;
  /** Page size in points; A4 by default. */
  width?: number;
  height?: number;
}

export interface BuiltForm {
  bytes: Uint8Array;
  pages: number;
  fields: number;
  pageSizeMm: { width: number; height: number };
  /**
   * Labels that could not be printed: pdf-lib's standard fonts cover Latin-1
   * only, so a CJK label becomes a field with no visible caption. Reported
   * instead of silently dropped.
   */
  unprintableLabels: string[];
}

const MM = 72 / 25.4;

export async function buildFillablePdf(specs: FieldSpec[], options: BuildFormOptions = {}): Promise<BuiltForm> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);

  const pageWidth = options.width ?? 595.28;
  const pageHeight = options.height ?? 841.89;
  const margin = 54;
  const rowHeight = 46;
  const fieldHeight = 22;
  const fieldWidth = pageWidth - margin * 2;

  const unprintableLabels: string[] = [];
  // pdf-lib's standard fonts cover Latin-1 only, so every caption is measured
  // before it is drawn: an unencodable one is reported, not silently dropped.
  const canEncode = (text: string) => {
    try {
      font.widthOfTextAtSize(text, 10);
      return true;
    } catch {
      return false;
    }
  };

  let page = doc.addPage([pageWidth, pageHeight]);
  let y = pageHeight - margin;

  doc.setTitle(options.title ?? "Fillable form");
  const title = options.title ?? "Fillable form";
  if (canEncode(title)) {
    page.drawText(trimToWidth(title, bold, 16, fieldWidth), {
      x: margin,
      y: y - 16,
      size: 16,
      font: bold,
      color: rgb(0.1, 0.1, 0.1),
    });
  } else {
    unprintableLabels.push(`标题：${title}`);
  }
  y -= 26;

  if (options.instructions) {
    page.drawText(trimToWidth(options.instructions, font, 9, fieldWidth), {
      x: margin,
      y: y - 9,
      size: 9,
      font,
      color: rgb(0.45, 0.45, 0.45),
    });
    y -= 18;
  }

  const form = doc.getForm();
  const newPage = () => {
    page = doc.addPage([pageWidth, pageHeight]);
    y = pageHeight - margin;
  };

  for (const spec of specs) {
    if (y - rowHeight < margin) newPage();

    if (canEncode(spec.label)) {
      page.drawText(trimToWidth(spec.label, font, 10.5, fieldWidth), {
        x: margin,
        y: y - 10.5,
        size: 10.5,
        font,
        color: rgb(0.15, 0.15, 0.15),
      });
    } else {
      unprintableLabels.push(spec.label);
    }
    y -= 16;

    if (spec.kind === "checkbox") {
      const box = form.createCheckBox(spec.label);
      box.addToPage(page, { x: margin, y: y - fieldHeight, width: 16, height: 16, borderWidth: 1 });
    } else if (spec.kind === "choice") {
      const dropdown = form.createDropdown(spec.label);
      dropdown.setOptions(spec.options);
      dropdown.addToPage(page, {
        x: margin,
        y: y - fieldHeight,
        width: fieldWidth,
        height: fieldHeight,
        borderWidth: 0.8,
      });
    } else {
      const text = form.createTextField(spec.label);
      text.addToPage(page, {
        x: margin,
        y: y - fieldHeight,
        width: fieldWidth,
        height: fieldHeight,
        borderWidth: 0.8,
      });
    }
    y -= fieldHeight + 10;
  }

  // A form that needs a fixed appearance stream opens with empty boxes in
  // viewers that refuse to generate appearances, so ask pdf-lib to write them.
  try {
    form.updateFieldAppearances(font);
  } catch {
    // A field name outside Latin-1 can make the appearance pass throw; the
    // fields still work in a viewer, so this is not fatal.
  }

  return {
    bytes: new Uint8Array(await doc.save()),
    pages: doc.getPageCount(),
    fields: specs.length,
    pageSizeMm: { width: round(pageWidth / MM), height: round(pageHeight / MM) },
    unprintableLabels,
  };
}

export interface FormFieldValue {
  name: string;
  type: string;
  value: string;
}

/**
 * Read every field and its current value. Checkbox values come back as "on" or
 * empty rather than true/false, which is how the PDF stores them.
 */
export async function listFormFields(bytes: Uint8Array): Promise<FormFieldValue[]> {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const form = doc.getForm();
  return form.getFields().map((field) => {
    const type = field.constructor.name.replace(/^PDF/, "");
    let value = "";
    try {
      if (type === "TextField") value = form.getTextField(field.getName()).getText() ?? "";
      else if (type === "CheckBox") value = form.getCheckBox(field.getName()).isChecked() ? "on" : "";
      else if (type === "Dropdown") value = form.getDropdown(field.getName()).getSelected()[0] ?? "";
      else if (type === "OptionList") value = form.getOptionList(field.getName()).getSelected()[0] ?? "";
      else if (type === "RadioGroup") value = form.getRadioGroup(field.getName()).getSelected() ?? "";
    } catch {
      value = "";
    }
    return { name: field.getName(), type, value };
  });
}

/** CSV of the values, quoted the way a spreadsheet expects. */
export function fieldsToCsv(fields: FormFieldValue[]): string {
  const escape = (value: string) => (/[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value);
  const rows = [["字段", "类型", "当前值"], ...fields.map((field) => [field.name, field.type, field.value])];
  return rows.map((row) => row.map(escape).join(",")).join("\r\n");
}

function trimToWidth(text: string, font: { widthOfTextAtSize: (t: string, s: number) => number }, size: number, max: number): string {
  if (font.widthOfTextAtSize(text, size) <= max) return text;
  let out = text;
  while (out.length > 1 && font.widthOfTextAtSize(`${out}…`, size) > max) out = out.slice(0, -1);
  return `${out}…`;
}

function round(value: number): number {
  return Math.round(value * 10) / 10;
}
