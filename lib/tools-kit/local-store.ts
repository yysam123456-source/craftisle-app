/**
 * Tiny localStorage wrapper with an in-memory fallback.
 *
 * Privacy modes and embedded browsers can throw on localStorage access. These
 * helpers never throw: when storage is unavailable they keep values for the
 * current session in memory so the page still works, and the UI can say so.
 */

const memory = new Map<string, string>();

function available(): Storage | null {
  try {
    if (typeof localStorage === "undefined") return null;
    const probe = "__craftisle_probe__";
    localStorage.setItem(probe, "1");
    localStorage.removeItem(probe);
    return localStorage;
  } catch {
    return null;
  }
}

/** True when persistent localStorage works in this browser. */
export function storageAvailable(): boolean {
  return available() !== null;
}

/** Read a string value, falling back to `fallback` when absent or unreadable. */
export function load(key: string, fallback = ""): string {
  const storage = available();
  if (!storage) return memory.get(key) ?? fallback;
  try {
    return storage.getItem(key) ?? fallback;
  } catch {
    return memory.get(key) ?? fallback;
  }
}

/** Persist a string. Returns true only when localStorage really accepted it. */
export function save(key: string, value: string): boolean {
  memory.set(key, value);
  const storage = available();
  if (!storage) return false;
  try {
    storage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

/** Remove a value from both localStorage and the in-memory fallback. */
export function remove(key: string): void {
  memory.delete(key);
  const storage = available();
  if (!storage) return;
  try {
    storage.removeItem(key);
  } catch {
    // The memory entry is already gone.
  }
}

/** Keys currently held in the in-memory fallback (for diagnostics). */
export function memoryKeys(): string[] {
  return Array.from(memory.keys());
}
