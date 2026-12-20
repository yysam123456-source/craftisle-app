/**
 * Blob download helper.
 *
 * Intentionally NOT importing `lib/file-toolbox.ts` — that module drags the
 * ZIP/AES implementation (≈490 lines) into every tool chunk that only wants a
 * one-line download. Keep this file at ~40 lines forever.
 */

/** Trigger a browser download for a Blob. Revokes the object URL afterwards. */
export function downloadBlob(blob: Blob, name: string): void {
  if (typeof document === "undefined") return;
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.rel = "noopener";
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  link.remove();
  // The browser starts reading the blob synchronously; a short delay keeps
  // Safari happy while still freeing the memory.
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/** Trigger a download for UTF-8 text. */
export function downloadText(
  text: string,
  name: string,
  mime = "text/plain;charset=utf-8"
): void {
  downloadBlob(new Blob([text], { type: mime }), name);
}
