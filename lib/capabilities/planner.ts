/**
 * 多跳链路规划器 —— Filee「跨格式自动找中间链路」的 Web 实现。
 *
 * BFS 在能力图上找 from → to 的最短路径，汇总每步的下载成本与诚实边界。
 */
import type { CapabilityEdge, ConversionPlan, PlannedStep } from "./types";
import { EDGES, edgesFor } from "./registry";

function mimeFamily(mime: string): string {
  return mime.split("/")[0];
}

function edgeProduces(edge: CapabilityEdge, target: string): boolean {
  return edge.to.some((t) => t === target || (t.endsWith("/*") && t.slice(0, -1) === target.slice(0, target.indexOf("/") + 1)));
}

function edgeAccepts(edge: CapabilityEdge, source: string): boolean {
  // 排除表优先 —— 防止通配边错误接住浏览器无法解码的格式（如 HEIC→canvas）
  if (edge.exclude?.some((x) => x === source || (x.endsWith("/*") && x.slice(0, -1) === source.slice(0, source.indexOf("/") + 1)))) {
    return false;
  }
  if (edge.from === source) return true;
  if (edge.from.endsWith("/*")) {
    return edge.from.slice(0, -1) === source.slice(0, source.indexOf("/") + 1);
  }
  if (edge.from === "document/*") {
    return /^(application\/(msword|vnd\.|pdf|rtf)|text\/(plain|html|csv))/.test(source) || source === "application/epub+zip";
  }
  return false;
}

/**
 * 找 from → to 的转换链路。
 *
 * 限制：BFS 最多 3 跳（避免链路过长导致质量与性能不可控）。
 */
export function plan(from: string, to: string): ConversionPlan | null {
  if (from === to) {
    return { from, to, steps: [], totalDownload: 0, notes: ["Already in target format."], supported: true };
  }

  interface Node { mime: string; path: PlannedStep[] }
  const queue: Node[] = [{ mime: from, path: [] }];
  const visited = new Set<string>([from]);

  while (queue.length) {
    const node = queue.shift()!;
    if (node.path.length >= 3) continue;

    for (const edge of EDGES) {
      if (!edgeAccepts(edge, node.mime)) continue;
      for (const target of edge.to) {
        if (target.includes("*")) continue; // 通配目标不参与 BFS
        if (visited.has(target)) continue;
        visited.add(target);

        const step: PlannedStep = { edge, from: node.mime, to: target };
        const path = [...node.path, step];

        if (target === to) {
          const notes: string[] = [];
          path.forEach((s) => {
            if (s.edge.limits?.qualityNote) notes.push(s.edge.limits.qualityNote);
          });
          return {
            from, to, steps: path,
            totalDownload: path.reduce((sum, s) => sum + (s.edge.limits?.downloadBytes ?? 0), 0),
            notes: [...new Set(notes)],
            supported: true,
          };
        }
        queue.push({ mime: target, path });
      }
    }
  }
  return null;
}

/** 某 MIME 当前可达的所有目标（一跳，用于「下一步」面板） */
export function nextSteps(from: string): { mime: string; edge: CapabilityEdge; tools: string[] }[] {
  const out: { mime: string; edge: CapabilityEdge; tools: string[] }[] = [];
  const seen = new Set<string>();
  for (const edge of edgesFor(from)) {
    if (edge.internal) continue;
    for (const to of edge.to) {
      if (to.includes("*") || seen.has(to)) continue;
      seen.add(to);
      out.push({ mime: to, edge, tools: edge.tools ?? [] });
    }
  }
  return out;
}

/** 工具 slug 推荐（替代 RECOMMENDED_BY_TYPE） */
export function recommendedTools(from: string): string[] {
  const out: string[] = [];
  nextSteps(from).forEach(({ tools }) => tools.forEach((t) => { if (!out.includes(t)) out.push(t); }));
  return out;
}
