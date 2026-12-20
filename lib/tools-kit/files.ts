/**
 * Local file reading helpers for the file-input tools.
 *
 * Hard rule (see PRD NFR-01): files are read with `File.arrayBuffer()` /
 * `File.text()` only. Nothing here ever opens a network request, and no
 * `FormData` is constructed anywhere in the kit.
 */

import { fail, ok, type ToolOutcome } from "./types";
import { fmtBytes } from "./format";

/** Convert a file size ceiling to a readable sentence fragment. */
export function describeLimit(maxBytes: number): string {
  return fmtBytes(maxBytes);
}

/** Reject a file that is larger than the local read ceiling. */
export function assertSize(file: File, maxBytes: number): ToolOutcome<File> {
  if (file.size === 0) {
    return fail(`"${file.name}" is empty (0 bytes).`);
  }
  if (file.size > maxBytes) {
    return fail(
      `"${file.name}" is ${fmtBytes(file.size)}, which is above this tool's ${describeLimit(
        maxBytes
      )} limit. Nothing was uploaded — the file was simply too large to decode here.`
    );
  }
  return ok(file);
}

/** Read a file as UTF-8 text. */
export async function readText(file: File): Promise<ToolOutcome<string>> {
  try {
    const text = await file.text();
    return ok(text);
  } catch {
    return fail(`Could not read "${file.name}" as text. Is it a binary file?`);
  }
}

/** Read a file as raw bytes. */
export async function readBytes(file: File): Promise<ToolOutcome<ArrayBuffer>> {
  try {
    const buffer = await file.arrayBuffer();
    return ok(buffer);
  } catch {
    return fail(`Could not read "${file.name}" from disk. Try selecting it again.`);
  }
}

/** Strip the extension from a file name ("a.b.csv" → "a.b"). */
export function baseName(fileName: string): string {
  const index = fileName.lastIndexOf(".");
  return index > 0 ? fileName.slice(0, index) : fileName;
}

/** Lower-cased extension without the dot ("" when the name has none). */
export function extension(fileName: string): string {
  const index = fileName.lastIndexOf(".");
  return index > 0 ? fileName.slice(index + 1).toLowerCase() : "";
}
