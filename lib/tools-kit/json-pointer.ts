/** RFC 6901 JSON Pointer parsing and mutation helpers. */

export type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

export function escapeToken(token: string): string {
  return token.replace(/~/g, "~0").replace(/\//g, "~1");
}

export function unescapeToken(token: string): string {
  return token.replace(/~1/g, "/").replace(/~0/g, "~");
}

/** Splits `/a/b/0` into `["a", "b", "0"]`; `""` is the whole document. */
export function parsePointer(pointer: string): string[] {
  if (pointer === "") return [];
  if (!pointer.startsWith("/")) {
    throw new Error(`JSON Pointer must be empty or start with "/", got "${pointer}".`);
  }
  return pointer.slice(1).split("/").map(unescapeToken);
}

export function formatPointer(tokens: string[]): string {
  return tokens.map((t) => `/${escapeToken(t)}`).join("");
}

export function isArrayIndex(token: string): boolean {
  return /^(0|[1-9][0-9]*)$/.test(token);
}

export function getAtPointer(root: Json, pointer: string): Json | undefined {
  let node: Json | undefined = root;
  for (const token of parsePointer(pointer)) {
    if (Array.isArray(node)) {
      if (!isArrayIndex(token)) return undefined;
      const index = Number(token);
      if (index >= node.length) return undefined;
      node = node[index];
    } else if (node !== null && typeof node === "object") {
      if (!Object.prototype.hasOwnProperty.call(node, token)) return undefined;
      node = (node as { [key: string]: Json })[token];
    } else {
      return undefined;
    }
  }
  return node;
}

/** Assigns through an existing parent chain; the parent must already exist. */
export function setAtPointer(root: Json, pointer: string, value: Json): void {
  const tokens = parsePointer(pointer);
  if (tokens.length === 0) throw new Error("Replacing the whole document is not supported here.");
  const parent = getAtPointer(root, formatPointer(tokens.slice(0, -1)));
  const key = tokens[tokens.length - 1];
  if (Array.isArray(parent)) {
    if (key === "-") {
      parent.push(value);
      return;
    }
    if (!isArrayIndex(key)) throw new Error(`"${key}" is not an array index.`);
    parent[Number(key)] = value;
    return;
  }
  if (parent !== null && typeof parent === "object") {
    (parent as { [key: string]: Json })[key] = value;
    return;
  }
  throw new Error(`Pointer parent "${formatPointer(tokens.slice(0, -1))}" does not exist.`);
}

export function removeAtPointer(root: Json, pointer: string): Json {
  const tokens = parsePointer(pointer);
  if (tokens.length === 0) throw new Error("Removing the whole document is not supported.");
  const parent = getAtPointer(root, formatPointer(tokens.slice(0, -1)));
  const key = tokens[tokens.length - 1];
  if (Array.isArray(parent)) {
    if (!isArrayIndex(key)) throw new Error(`"${key}" is not an array index.`);
    const index = Number(key);
    if (index >= parent.length) throw new Error(`Index ${index} is past the end of the array.`);
    return parent.splice(index, 1)[0];
  }
  if (parent !== null && typeof parent === "object" && Object.prototype.hasOwnProperty.call(parent, key)) {
    const removed = (parent as { [key: string]: Json })[key];
    delete (parent as { [key: string]: Json })[key];
    return removed;
  }
  throw new Error(`Path "${pointer}" does not exist.`);
}
