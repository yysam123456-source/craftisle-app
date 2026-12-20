/**
 * Clipboard helper. Deliberately dependency-free: no toast import, so a shell
 * can decide how to surface the confirmation (inline label + aria-live region).
 *
 * Falls back to `document.execCommand("copy")` for browsers that block
 * `navigator.clipboard` (for example non-secure origins).
 */

/** Copy `text` to the clipboard. Resolves `true` when the copy succeeded. */
export async function copyText(text: string): Promise<boolean> {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to the legacy path below.
    }
  }
  return legacyCopy(text);
}

/** Hidden-textarea fallback used when the async clipboard API is unavailable. */
function legacyCopy(text: string): boolean {
  if (typeof document === "undefined") return false;
  const area = document.createElement("textarea");
  area.value = text;
  area.setAttribute("readonly", "true");
  area.style.position = "fixed";
  area.style.top = "-1000px";
  area.style.left = "-1000px";
  area.style.opacity = "0";
  document.body.appendChild(area);
  let succeeded = false;
  try {
    area.select();
    area.setSelectionRange(0, area.value.length);
    succeeded = document.execCommand("copy");
  } catch {
    succeeded = false;
  } finally {
    document.body.removeChild(area);
  }
  return succeeded;
}
