/**
 * ER diagram kit — a tiny schema DSL drawn as boxes, with relations taken from
 * `->` references so the picture and the text can never disagree.
 *
 * DSL:
 *   table users {
 *     id int pk
 *     email varchar unique
 *     team_id int -> teams.id
 *   }
 *
 * Field flags: `pk`, `unique`, `null` (nullable), `index`. The arrow form
 * `field type -> other.field` declares a foreign key, and the box for the target
 * table is created automatically if the schema does not declare it.
 */

import { arrowMarker, escapeXml, lineNode, rectNode, svgDoc, textNode } from "./diagram-kit";
import { fail, ok, type ToolOutcome } from "./types";

export type ErField = {
  name: string;
  type: string;
  pk: boolean;
  unique: boolean;
  nullable: boolean;
  references?: { table: string; field: string };
};

export type ErTable = { name: string; fields: ErField[] };
export type ErRelation = { from: string; fromField: string; to: string; toField: string };

export type ErSchema = { tables: ErTable[]; relations: ErRelation[] };

export const ER_SAMPLE = `table users {
  id int pk
  email varchar unique
  name varchar
  team_id int -> teams.id
}

table teams {
  id int pk
  name varchar unique
  owner_id int -> users.id
}

table orders {
  id int pk
  user_id int -> users.id
  total_cents int
  placed_at timestamptz
}`;

const FLAGS = new Set(["pk", "unique", "null", "nullable", "index"]);

/** Parse the schema DSL. */
export function parseEr(text: string): ToolOutcome<ErSchema> {
  if (!text.trim()) return fail("Paste a schema first, for example \"table users { id int pk }\".");
  const tables: ErTable[] = [];
  const relations: ErRelation[] = [];
  const problems: string[] = [];
  let current: ErTable | null = null;
  let openedAt = 0;

  for (const [index, rawLine] of text.split(/\r?\n/).entries()) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#") || line.startsWith("//")) continue;

    const open = line.match(/^table\s+([A-Za-z_][\w]*)\s*\{$/i);
    if (open) {
      if (current) problems.push(`Line ${index + 1}: table "${current.name}" is missing its closing brace.`);
      const name = open[1];
      if (tables.some((table) => table.name === name)) {
        problems.push(`Line ${index + 1}: table "${name}" is declared twice.`);
      }
      current = { name, fields: [] };
      tables.push(current);
      openedAt = index + 1;
      continue;
    }

    if (line === "}") {
      if (!current) {
        problems.push(`Line ${index + 1}: closing brace without an open table.`);
      } else if (current.fields.length === 0) {
        problems.push(`Line ${index + 1}: table "${current.name}" has no fields.`);
      }
      current = null;
      continue;
    }

    if (!current) {
      problems.push(`Line ${index + 1}: "${line}" sits outside a table block.`);
      continue;
    }

    const parts = line.split(/\s+/);
    if (parts.length < 2) {
      problems.push(`Line ${index + 1}: a field needs a name and a type ("${line}").`);
      continue;
    }
    const [name, type] = parts;
    const field: ErField = { name, type, pk: false, unique: false, nullable: true };
    let expectsRef = false;
    for (const token of parts.slice(2)) {
      if (token === "->") {
        expectsRef = true;
        continue;
      }
      if (expectsRef) {
        expectsRef = false;
        const target = token.split(".");
        if (target.length !== 2) {
          problems.push(`Line ${index + 1}: write a reference as "-> table.field".`);
          continue;
        }
        field.references = { table: target[0], field: target[1] };
        relations.push({ from: current.name, fromField: name, to: target[0], toField: target[1] });
        continue;
      }
      if (token.startsWith("->")) {
        const target = token.slice(2).split(".");
        if (target.length !== 2) {
          problems.push(`Line ${index + 1}: write a reference as "-> table.field".`);
          continue;
        }
        field.references = { table: target[0], field: target[1] };
        relations.push({ from: current.name, fromField: name, to: target[0], toField: target[1] });
        continue;
      }
      const lower = token.toLowerCase();
      if (lower === "pk") {
        field.pk = true;
        field.nullable = false;
      } else if (lower === "unique") {
        field.unique = true;
      } else if (lower === "null" || lower === "nullable") {
        field.nullable = true;
      } else if (lower === "notnull") {
        field.nullable = false;
      } else if (!FLAGS.has(lower)) {
        problems.push(`Line ${index + 1}: "${token}" is not a flag this previewer knows (pk, unique, null, index).`);
      }
    }
    current.fields.push(field);
  }

  if (current) problems.push(`Table "${current.name}" (line ${openedAt}) is never closed with "}".`);
  if (problems.length > 0) return { ok: false, issues: problems.map((message) => ({ message })) };
  if (tables.length === 0) return fail("No tables were found.");

  // Referenced tables that were never declared: show them as stubs rather than
  // dropping the edge, because a missing relation is the error people miss.
  for (const relation of relations) {
    if (!tables.some((table) => table.name === relation.to)) {
      tables.push({
        name: relation.to,
        fields: [{ name: relation.toField, type: "?", pk: false, unique: false, nullable: true }],
      });
    }
  }
  return ok({ tables, relations });
}

export type ErLayout = {
  positions: Map<string, { x: number; y: number; w: number; h: number }>;
  width: number;
  height: number;
};

const HEADER = 26;
const ROW = 20;
const PAD = 10;

/** Two-column grid of boxes, sized to their longest field line. */
export function layoutEr(schema: ErSchema, columns = 2): ErLayout {
  const boxes = schema.tables.map((table) => {
    const label = `${table.name}`;
    const fieldWidth = Math.max(
      ...table.fields.map((field) => `${field.name}  ${field.type}${field.references ? ` → ${field.references.table}.${field.references.field}` : ""}`.length * 6.6),
      label.length * 8,
      120,
    );
    return { name: table.name, w: Math.round(fieldWidth + 44), h: HEADER + table.fields.length * ROW + PAD };
  });

  const gapX = 70;
  const gapY = 56;
  const cols = Math.min(Math.max(columns, 1), 3);
  const rows: (typeof boxes)[] = [];
  boxes.forEach((box, index) => {
    const row = Math.floor(index / cols);
    rows[row] = rows[row] ?? [];
    rows[row].push(box);
  });

  const positions = new Map<string, { x: number; y: number; w: number; h: number }>();
  let y = 28;
  let width = 0;
  for (const row of rows) {
    let x = 26;
    for (const box of row) {
      positions.set(box.name, { x, y, w: box.w, h: box.h });
      x += box.w + gapX;
    }
    width = Math.max(width, x - gapX + 26);
    y += Math.max(...row.map((box) => box.h)) + gapY;
  }
  return { positions, width: Math.max(width, 400), height: Math.max(y - gapY + 30, 220) };
}

export function renderErSvg(schema: ErSchema, options: { title?: string; columns?: number } = {}): string {
  const layout = layoutEr(schema, options.columns ?? 2);
  const parts: string[] = [arrowMarker("#2563eb")];

  for (const relation of schema.relations) {
    const from = layout.positions.get(relation.from);
    const to = layout.positions.get(relation.to);
    if (!from || !to) continue;
    const fromRight = from.x + from.w;
    const start = { x: fromRight, y: from.y + HEADER / 2 };
    const end = { x: to.x, y: to.y + HEADER / 2 };
    const midX = (start.x + end.x) / 2;
    const path =
      `M ${start.x} ${start.y} L ${midX} ${start.y} L ${midX} ${end.y} L ${end.x} ${end.y}`;
    parts.push(
      `<path d="${path}" fill="none" stroke="#2563eb" stroke-width="1.4" marker-end="url(#arrow-2563eb)"/>`,
    );
  }

  for (const table of schema.tables) {
    const box = layout.positions.get(table.name)!;
    parts.push(rectNode(box.x, box.y, box.w, box.h, { fill: "#ffffff", stroke: "#94a3b8", radius: 6 }));
    parts.push(
      `<path d="M ${box.x} ${box.y + HEADER} L ${box.x + box.w} ${box.y + HEADER}" stroke="#cbd5e1" stroke-width="1"/>`,
    );
    parts.push(rectNode(box.x, box.y, box.w, HEADER, { fill: "#e2e8f0", stroke: "#94a3b8", radius: 6 }));
    parts.push(textNode(box.x + 10, box.y + 17, table.name, { size: 13, weight: 700 }));
    table.fields.forEach((field, index) => {
      const rowY = box.y + HEADER + 14 + index * ROW;
      const marker = field.pk ? "PK" : field.references ? "FK" : field.unique ? "UQ" : "";
      if (marker) {
        parts.push(textNode(box.x + 8, rowY, marker, { size: 9, fill: field.pk ? "#b45309" : "#2563eb", weight: 700 }));
      }
      parts.push(textNode(box.x + 30, rowY, field.name, { size: 12, weight: field.pk ? 600 : 400 }));
      parts.push(textNode(box.x + box.w - 10, rowY, field.type, { size: 11, fill: "#64748b", anchor: "end" }));
    });
  }

  const footer = `${schema.tables.length} tables · ${schema.relations.length} relations · PK primary key · FK foreign key · UQ unique`;
  parts.push(textNode(16, layout.height - 8, footer, { size: 10, fill: "#6b7280" }));

  return svgDoc(parts.join(""), {
    width: Math.round(layout.width),
    height: Math.round(layout.height),
    title: options.title ?? "Entity relationship diagram",
  });
}

/** Text equivalent, table by table, for the copyable footnote. */
export function formatEr(schema: ErSchema): string {
  const lines: string[] = [];
  for (const table of schema.tables) {
    lines.push(`${table.name} (${table.fields.length} fields)`);
    for (const field of table.fields) {
      const flags = [field.pk ? "PK" : "", field.unique ? "unique" : "", field.nullable ? "" : "not null"]
        .filter(Boolean)
        .join(", ");
      const ref = field.references ? ` → ${field.references.table}.${field.references.field}` : "";
      lines.push(`  ${field.name} ${field.type}${flags ? ` [${flags}]` : ""}${ref}`);
    }
  }
  if (schema.relations.length) {
    lines.push("Relations:");
    for (const relation of schema.relations) {
      lines.push(`  ${relation.from}.${relation.fromField} → ${relation.to}.${relation.toField}`);
    }
  }
  return lines.join("\n");
}

export const ER_NOTES =
  "Referenced tables that are not declared still appear, as one-field stubs — a silent dropped edge is the " +
  "mistake this previewer is meant to catch.";

/** Escape helper kept local so the component never builds markup by hand. */
export const erEscape = (value: string) => escapeXml(value);
