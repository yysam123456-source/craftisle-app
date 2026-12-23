/**
 * Unix file modes: octal ↔ symbolic, plus what each bit actually allows.
 */

const BITS = [
  { bit: 0o400, who: "user", what: "read", char: "r" },
  { bit: 0o200, who: "user", what: "write", char: "w" },
  { bit: 0o100, who: "user", what: "execute", char: "x" },
  { bit: 0o040, who: "group", what: "read", char: "r" },
  { bit: 0o020, who: "group", what: "write", char: "w" },
  { bit: 0o010, who: "group", what: "execute", char: "x" },
  { bit: 0o004, who: "other", what: "read", char: "r" },
  { bit: 0o002, who: "other", what: "write", char: "w" },
  { bit: 0o001, who: "other", what: "execute", char: "x" },
] as const;

export type ModeReport = {
  mode: number;
  octal: string;
  symbolic: string;
  bits: { who: string; read: boolean; write: boolean; execute: boolean }[];
  special: { setuid: boolean; setgid: boolean; sticky: boolean };
  notes: string[];
};

/** Symbolic string (`rwxr-xr-x`) with setuid/setgid/sticky shown in the x slots. */
export function modeToSymbolic(mode: number): string {
  const special = { setuid: (mode & 0o4000) !== 0, setgid: (mode & 0o2000) !== 0, sticky: (mode & 0o1000) !== 0 };
  let out = "";
  for (let index = 0; index < 9; index += 1) {
    const entry = BITS[index];
    out += mode & entry.bit ? entry.char : "-";
  }
  const chars = out.split("");
  if (special.setuid) chars[2] = mode & 0o100 ? "s" : "S";
  if (special.setgid) chars[5] = mode & 0o010 ? "s" : "S";
  if (special.sticky) chars[8] = mode & 0o001 ? "t" : "T";
  return chars.join("");
}

/** Explain a mode in words, per class. */
export function explainMode(mode: number): ModeReport {
  const bits = [0, 3, 6].map((offset) => ({
    who: ["user", "group", "other"][offset / 3],
    read: (mode & BITS[offset].bit) !== 0,
    write: (mode & BITS[offset + 1].bit) !== 0,
    execute: (mode & BITS[offset + 2].bit) !== 0,
  }));
  const special = {
    setuid: (mode & 0o4000) !== 0,
    setgid: (mode & 0o2000) !== 0,
    sticky: (mode & 0o1000) !== 0,
  };
  const notes: string[] = [];
  if (bits.every((entry) => entry.write)) notes.push("三个类都能写：任何用户都能改这个文件。");
  if (bits.every((entry) => entry.read && entry.write && entry.execute)) notes.push("777：完全开放，只适合临时场景。");
  if (!bits[0].read && bits[2].read) notes.push("所有者读不了但其他人能读，通常是笔误。");
  if (bits[0].execute && !bits[0].read) notes.push("只能执行、不能读：二进制程序常见，脚本会失败。");
  if (!bits[2].read && !bits[2].write && !bits[2].execute) notes.push("其他人无任何权限。");
  if (special.setuid) notes.push("setuid：执行时以文件所有者的身份运行，权限放大要谨慎。");
  if (special.setgid) notes.push("setgid：执行时继承文件所属组；目录上表示新建文件继承组。");
  if (special.sticky) notes.push("sticky：只有文件所有者能删除自己在该目录下的文件（/tmp 就是 1777）。");
  return {
    mode,
    octal: (mode & 0o7777).toString(8).padStart(3, "0"),
    symbolic: modeToSymbolic(mode),
    bits,
    special,
    notes,
  };
}

/** Parse `755`, `0755`, `rwxr-xr-x`, or a leading file-type letter like `-rwxr-xr-x`. */
export function parseModeInput(input: string): { mode: number } | { error: string } {
  const text = (input || "").trim();
  if (!text) return { error: "先输入一个权限：755、0755 或 rwxr-xr-x。" };
  if (/^[bcdlps-]?[rwxStTs-]{9}$/.test(text)) {
    const symbolic = text.slice(-9);
    let mode = 0;
    for (let index = 0; index < 9; index += 1) {
      const char = symbolic[index];
      const lower = char.toLowerCase();
      if (lower === "r") mode |= BITS[index].bit;
      else if (lower === "w") mode |= BITS[index].bit;
      else if (lower === "x" || lower === "s" || lower === "t") mode |= BITS[index].bit;
    }
    if (symbolic[2] === "s" || symbolic[2] === "S") mode |= 0o4000;
    if (symbolic[5] === "s" || symbolic[5] === "S") mode |= 0o2000;
    if (symbolic[8] === "t" || symbolic[8] === "T") mode |= 0o1000;
    return { mode };
  }
  const digits = text.replace(/^0o/i, "");
  if (!/^[0-7]{1,4}$/.test(digits)) {
    return { error: "八进制只接受 0–7，最多四位（含 setuid/setgid/sticky）。" };
  }
  return { mode: parseInt(digits, 8) };
}

/** Apply a symbolic change such as `u+x,g-w,o=r` to a base mode. */
export function applySymbolicChange(base: number, spec: string): { mode: number } | { error: string } {
  const clauses = (spec || "").split(",").map((part) => part.trim()).filter(Boolean);
  if (!clauses.length) return { error: "写一条变更，例如 u+x 或 g-w,o=r。" };
  let mode = base;
  for (const clause of clauses) {
    const match = /^([ugoa]*)([+\-=])([rwxXst]*)$/.exec(clause);
    if (!match) return { error: `看不懂这一段：「${clause}」。格式是 [ugoa][+-=][rwxst]。` };
    const who = match[1] || "a";
    const operator = match[2] as "+" | "-" | "=";
    const flags = match[3];
    const classes = who.includes("a") ? ["u", "g", "o"] : who.split("");
    const maskOf = (letter: string): number => (letter === "u" ? 0o700 : letter === "g" ? 0o070 : 0o007);
    let mask = 0;
    for (const letter of flags) {
      if (letter === "r") mask |= 0o444;
      else if (letter === "w") mask |= 0o222;
      else if (letter === "x" || letter === "X") mask |= 0o111;
      else if (letter === "s") mask |= 0o6000;
      else if (letter === "t") mask |= 0o1000;
    }
    for (const letter of classes) {
      const scoped = mask & (maskOf(letter) | (mask & 0o7000));
      if (operator === "+") mode |= scoped;
      else if (operator === "-") mode &= ~scoped;
      else {
        mode &= ~maskOf(letter);
        mode |= scoped;
      }
    }
  }
  return { mode: mode & 0o7777 };
}

/** Umask → the mode a new file/directory ends up with. */
export function applyUmask(base: number, umask: number): number {
  return base & ~umask & 0o7777;
}

/** One-line chmod command for copy/paste. */
export function chmodCommand(mode: number, target = "file"): string {
  return `chmod ${(mode & 0o7777).toString(8)} ${target}`;
}
