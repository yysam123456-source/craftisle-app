/**
 * Offline Markdown link checks: relative targets and GitHub-like heading
 * anchors. Only the files you provide are examined; no URL is fetched.
 */

import { fail, ok, type ToolOutcome } from "./types";

export interface MarkdownFile {
  path: string;
  text: string;
}

export interface LinkIssue {
  file: string;
  line: number;
  target: string;
  reason: string;
}

export interface LinkReport {
  checked: number;
  broken: LinkIssue[];
  anchors: { file: string; heading: string; slug: string }[];
}

/** GitHub-style heading slug (lower case, punctuation removed, dashes). */
export function headingSlug(heading: string): string {
  return heading
    .trim()
    .toLowerCase()
    .replace(/<[^>]*>/g, "")
    .replace(/[^\p{L}\p{N}\s-]/gu, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

function normalize(filePath: string): string {
  return filePath.replace(/^\.\//, "").replace(/\\/g, "/");
}

function resolveTarget(from: string, target: string): string {
  const clean = normalize(target.split("#")[0].split("?")[0]);
  if (!clean) return normalize(from);
  if (clean.startsWith("/")) return clean.slice(1);
  const segments = normalize(from).split("/").slice(0, -1);
  for (const part of clean.split("/")) {
    if (part === "." || part === "") continue;
    if (part === "..") segments.pop();
    else segments.push(part);
  }
  return segments.join("/");
}

/** Check relative links and anchors across a set of local Markdown files. */
export function checkLocalLinks(files: MarkdownFile[]): ToolOutcome<LinkReport> {
  if (files.length === 0) return fail("Choose at least one Markdown file.");
  if (files.length > 200) return fail("At most 200 files can be checked at once.");
  const paths = new Set(files.map((file) => normalize(file.path)));
  const anchors = new Map<string, Set<string>>();
  for (const file of files) {
    const slugs = new Set<string>();
    for (const line of file.text.split(/\r?\n/)) {
      const match = /^#{1,6}\s+(.+?)\s*#*\s*$/.exec(line);
      if (match) slugs.add(headingSlug(match[1]));
    }
    anchors.set(normalize(file.path), slugs);
  }

  const broken: LinkIssue[] = [];
  let checked = 0;
  const pattern = /!?\[[^\]]*\]\(([^)]+)\)/g;
  for (const file of files) {
    const lines = file.text.split(/\r?\n/);
    for (let index = 0; index < lines.length; index += 1) {
      let match: RegExpExecArray | null;
      pattern.lastIndex = 0;
      while ((match = pattern.exec(lines[index])) !== null) {
        const raw = match[1].trim();
        if (/^(?:https?:|mailto:|data:|#)/i.test(raw)) continue;
        checked += 1;
        const [targetPart, fragment] = raw.split("#");
        const resolved = resolveTarget(file.path, targetPart);
        if (!paths.has(resolved)) {
          broken.push({ file: file.path, line: index + 1, target: raw, reason: `No selected file matches "${resolved}"` });
          continue;
        }
        if (fragment && !anchors.get(resolved)?.has(fragment.toLowerCase())) {
          broken.push({ file: file.path, line: index + 1, target: raw, reason: `No heading "${fragment}" in ${resolved}` });
        }
      }
    }
  }

  return ok({
    checked,
    broken,
    anchors: Array.from(anchors.entries()).flatMap(([file, slugs]) =>
      Array.from(slugs).map((slug) => ({ file, heading: slug.replace(/-/g, " "), slug }))
    ),
  });
}
