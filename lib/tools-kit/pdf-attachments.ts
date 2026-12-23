/**
 * Embedded files (PDF attachments).
 *
 * A PDF can carry other files inside it — a CSV behind a report, a font, an
 * XML invoice. They live in the catalog's name tree, not in the page content, so
 * a viewer that only renders pages never shows them; the file appears to have
 * lost its attachment.
 *
 * pdf-lib exposes the object model but no helper for this, so the name tree is
 * walked by hand and each stream is decoded with pdf-lib's own filters.
 */

import {
  PDFArray,
  PDFDict,
  PDFDocument,
  PDFHexString,
  PDFName,
  PDFRawStream,
  PDFString,
  decodePDFRawStream,
} from "pdf-lib";

export interface AttachmentInfo {
  name: string;
  size: number;
  /** MIME-ish hint from the /Subtype entry, when present. */
  subtype: string | null;
}

interface Resolved {
  info: AttachmentInfo;
  stream: PDFRawStream;
}

/**
 * Walk Names → EmbeddedFiles → Names, handling both the flat array form and a
 * nested Kids tree, because real files use both.
 */
export async function listAttachments(bytes: Uint8Array): Promise<AttachmentInfo[]> {
  return (await readAll(bytes)).map((entry) => entry.info);
}

export async function extractAttachment(bytes: Uint8Array, name: string): Promise<Uint8Array> {
  const all = await readAll(bytes);
  const found = all.find((entry) => entry.info.name === name);
  if (!found) throw new Error(`没有名为「${name}」的附件。`);
  // FlateDecode is the common case; a stream with no filter decodes to itself.
  const filters = found.stream.dict.get(PDFName.of("Filter"));
  if (!filters) return found.stream.asUint8Array();
  try {
    const decoded = decodePDFRawStream(found.stream).decode();
    return new Uint8Array(decoded);
  } catch {
    return found.stream.asUint8Array();
  }
}

async function readAll(bytes: Uint8Array): Promise<Resolved[]> {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const names = doc.catalog.lookupMaybe(PDFName.of("Names"), PDFDict);
  if (!names) return [];
  const embedded = names.lookupMaybe(PDFName.of("EmbeddedFiles"), PDFDict);
  if (!embedded) return [];

  const out: Resolved[] = [];
  walkNameTree(doc, embedded, out);
  return out;
}

function walkNameTree(doc: PDFDocument, node: PDFDict, out: Resolved[]): void {
  const names = node.lookupMaybe(PDFName.of("Names"), PDFArray);
  if (names) {
    // Pairs of [key, value]; the key is a string, the value a file spec.
    for (let index = 0; index + 1 < names.size(); index += 2) {
      const key = names.lookupMaybe(index, PDFString, PDFHexString);
      const spec = names.lookupMaybe(index + 1, PDFDict);
      if (!(spec instanceof PDFDict)) continue;
      const stream = resolveStream(doc, spec);
      if (!stream) continue;
      const name = key ? key.decodeText() : `attachment-${index / 2 + 1}`;
      // /Subtype on the file spec is a MIME type in some writers; when it is
      // absent or not a name, the caller gets null rather than a guess.
      const subtypeEntry = spec.lookupMaybe(PDFName.of("Subtype"), PDFName) ?? null;
      out.push({
        info: {
          name: name.replace(/^\//, ""),
          size: stream.contents.length,
          subtype: subtypeEntry ? subtypeEntry.decodeText() : null,
        },
        stream,
      });
    }
  }

  const kids = node.lookupMaybe(PDFName.of("Kids"), PDFArray);
  if (kids) {
    for (let index = 0; index < kids.size(); index += 1) {
      const kid = kids.lookup(index);
      if (kid instanceof PDFDict) walkNameTree(doc, kid, out);
    }
  }
}

function resolveStream(doc: PDFDocument, spec: PDFDict): PDFRawStream | null {
  const ef = spec.lookupMaybe(PDFName.of("EF"), PDFDict);
  if (!ef) return null;
  const entry = ef.get(PDFName.of("F"));
  if (!entry) return null;
  // /F is normally an indirect reference to the stream.
  const resolved = doc.context.lookup(entry);
  return resolved instanceof PDFRawStream ? resolved : null;
}

/** Human-readable report, since the tool's main job is telling you what is inside. */
export function describeAttachments(list: AttachmentInfo[]): string {
  if (list.length === 0) return "这份 PDF 没有嵌入附件。";
  const kb = (size: number) => (size < 1024 ? `${size} B` : size < 1024 * 1024 ? `${(size / 1024).toFixed(0)} KB` : `${(size / 1024 / 1024).toFixed(1)} MB`);
  return [`共 ${list.length} 个附件：`, ...list.map((item, index) => `${index + 1}. ${item.name} · ${kb(item.size)}`)].join("\n");
}
