/**
 * BPMN 2.0 previewer kit — parses the diagram-relevant subset of a BPMN file
 * into a process model, checks it, and draws it with the standard glyphs.
 *
 * What is read: `<bpmn:process>` and its flow nodes (start/end events, tasks,
 * the five gateway kinds, sub-processes flattened), `sequenceFlow` with
 * `sourceRef`/`targetRef` and an optional condition, and the process name.
 *
 * What is deliberately out of scope: collaboration and pools, message flows,
 * boundary events, data objects, DI (BPMNDiagram coordinates) and BPMN
 * attributes such as loop markers. Those are listed as skipped in the report so
 * a preview is never mistaken for a full validation.
 *
 * The layout is layered left-to-right along the sequence flows, the same way a
 * BPMN diagram is usually read, and it is deterministic so two renders of the
 * same file match.
 */

import { attributeValue, childElements, parseXml, rootElement, allElements, type XmlElement } from "./xml-dom";
import { arrowMarker, escapeXml, lineNode, n2, rectNode, svgDoc, textNode } from "./diagram-kit";
import { fail, ok, type ToolOutcome } from "./types";

export type BpmnNodeKind =
  | "startEvent"
  | "endEvent"
  | "task"
  | "userTask"
  | "serviceTask"
  | "scriptTask"
  | "sendTask"
  | "receiveTask"
  | "manualTask"
  | "businessRuleTask"
  | "exclusiveGateway"
  | "parallelGateway"
  | "inclusiveGateway"
  | "eventBasedGateway"
  | "subProcess";

export type BpmnNode = { id: string; kind: BpmnNodeKind; name: string };
export type BpmnFlow = { id: string; from: string; to: string; name?: string; condition?: string };
export type BpmnProcess = { id: string; name: string; nodes: BpmnNode[]; flows: BpmnFlow[] };
export type BpmnModel = {
  processes: BpmnProcess[];
  issues: string[];
  warnings: string[];
  skipped: string[];
};

export const BPMN_SAMPLE = `<?xml version="1.0" encoding="UTF-8"?>
<bpmn:definitions xmlns:bpmn="http://www.omg.org/spec/BPMN/20100524/MODEL">
  <bpmn:process id="order" name="Order fulfilment">
    <bpmn:startEvent id="start" name="Order received" />
    <bpmn:task id="check" name="Check stock" />
    <bpmn:exclusiveGateway id="inStock" name="In stock?" />
    <bpmn:task id="ship" name="Pack and ship" />
    <bpmn:task id="backorder" name="Back-order" />
    <bpmn:endEvent id="done" name="Shipped" />
    <bpmn:sequenceFlow id="f1" sourceRef="start" targetRef="check" />
    <bpmn:sequenceFlow id="f2" sourceRef="check" targetRef="inStock" />
    <bpmn:sequenceFlow id="f3" sourceRef="inStock" targetRef="ship" name="yes" />
    <bpmn:sequenceFlow id="f4" sourceRef="inStock" targetRef="backorder" name="no" />
    <bpmn:sequenceFlow id="f5" sourceRef="ship" targetRef="done" />
    <bpmn:sequenceFlow id="f6" sourceRef="backorder" targetRef="check" />
  </bpmn:process>
</bpmn:definitions>`;

const TASK_KINDS: BpmnNodeKind[] = [
  "task",
  "userTask",
  "serviceTask",
  "scriptTask",
  "sendTask",
  "receiveTask",
  "manualTask",
  "businessRuleTask",
];

const GATEWAY_KINDS: BpmnNodeKind[] = [
  "exclusiveGateway",
  "parallelGateway",
  "inclusiveGateway",
  "eventBasedGateway",
];

const KNOWN: BpmnNodeKind[] = ["startEvent", "endEvent", "subProcess", ...TASK_KINDS, ...GATEWAY_KINDS];

/** `bpmn:task` → `task`; keeps the parser namespace-agnostic. */
function localName(name: string): string {
  const index = name.indexOf(":");
  return index === -1 ? name : name.slice(index + 1);
}

function isFlowNode(kind: string): kind is BpmnNodeKind {
  return (KNOWN as string[]).includes(kind);
}

export function nodeKindLabel(kind: BpmnNodeKind): string {
  if (kind === "startEvent") return "Start event";
  if (kind === "endEvent") return "End event";
  if (kind === "exclusiveGateway") return "Exclusive gateway";
  if (kind === "parallelGateway") return "Parallel gateway";
  if (kind === "inclusiveGateway") return "Inclusive gateway";
  if (kind === "eventBasedGateway") return "Event-based gateway";
  if (kind === "subProcess") return "Sub-process";
  if (kind === "task") return "Task";
  return `${kind.replace(/Task$/, "")} task`;
}

/** Parse a BPMN document into processes, flows and a diagnostics list. */
export function parseBpmn(xml: string): ToolOutcome<BpmnModel> {
  if (!xml.trim()) return fail("Paste a BPMN file first. The root element should be <bpmn:definitions>.");
  const parsed = parseXml(xml);
  if (!parsed.ok) {
    const issue = parsed.issues[0];
    return fail(`The XML does not parse: ${issue.message}`, issue.path);
  }
  const root = rootElement(parsed.value);
  if (!root) return fail("The document has no root element.");
  if (localName(root.name) !== "definitions") {
    return fail(`Expected <definitions> as the root element, found <${root.name}>.`);
  }

  const issues: string[] = [];
  const warnings: string[] = [];
  const skipped = new Set<string>();
  const processes: BpmnProcess[] = [];

  for (const child of childElements(root)) {
    const kind = localName(child.name);
    if (kind === "collaboration") {
      skipped.add("collaboration, pools and lanes");
      continue;
    }
    if (kind !== "process") {
      if (kind !== "diagram") skipped.add(kind);
      continue;
    }
    const processId = attributeValue(child, "id") ?? "process";
    const processName = attributeValue(child, "name") ?? processId;
    const nodes: BpmnNode[] = [];
    const flows: BpmnFlow[] = [];
    const seen = new Set<string>();

    for (const element of allElements(child)) {
      const elementKind = localName(element.name);
      const id = attributeValue(element, "id");
      if (isFlowNode(elementKind)) {
        if (!id) {
          issues.push(`A <${elementKind}> has no id, so a sequence flow cannot reference it.`);
          continue;
        }
        if (seen.has(id)) issues.push(`Element id "${id}" is used twice.`);
        seen.add(id);
        nodes.push({ id, kind: elementKind, name: attributeValue(element, "name") ?? id });
        continue;
      }
      if (elementKind === "sequenceFlow") {
        const from = attributeValue(element, "sourceRef");
        const to = attributeValue(element, "targetRef");
        if (!from || !to) {
          issues.push(`Sequence flow "${id ?? "(no id)"}" is missing sourceRef or targetRef.`);
          continue;
        }
        const condition = childElements(element).find(
          (candidate) => localName(candidate.name) === "conditionExpression",
        );
        flows.push({
          id: id ?? `${from}->${to}`,
          from,
          to,
          name: attributeValue(element, "name"),
          condition: condition ? attributeValue(condition, "conditionValue") ?? undefined : undefined,
        });
        continue;
      }
      if (elementKind === "laneSet") {
        skipped.add("laneSet (lanes drawn flat)");
        continue;
      }
      if (["textAnnotation", "association", "dataObject", "boundaryEvent", "messageFlow"].includes(elementKind)) {
        skipped.add(elementKind);
      }
    }

    const ids = new Set(nodes.map((node) => node.id));
    for (const flow of flows) {
      if (!ids.has(flow.from)) issues.push(`Flow "${flow.id}" starts at "${flow.from}", which is not in this process.`);
      if (!ids.has(flow.to)) issues.push(`Flow "${flow.id}" ends at "${flow.to}", which is not in this process.`);
    }
    if (!nodes.some((node) => node.kind === "startEvent")) issues.push("The process has no start event.");
    if (!nodes.some((node) => node.kind === "endEvent")) warnings.push("The process has no end event.");
    for (const node of nodes) {
      const outgoing = flows.filter((flow) => flow.from === node.id).length;
      const incoming = flows.filter((flow) => flow.to === node.id).length;
      if (node.kind === "endEvent" && outgoing > 0) warnings.push(`End event "${node.name}" has an outgoing flow.`);
      if (node.kind !== "endEvent" && outgoing === 0 && nodes.length > 1) {
        warnings.push(`"${node.name}" has no outgoing flow — execution stops there.`);
      }
      if (node.kind !== "startEvent" && incoming === 0 && nodes.length > 1) {
        warnings.push(`"${node.name}" has no incoming flow and can never run.`);
      }
    }
    processes.push({ id: processId, name: processName, nodes, flows });
  }

  if (processes.length === 0) return fail("No <process> element was found inside <definitions>.");
  const totalNodes = processes.reduce((sum, process) => sum + process.nodes.length, 0);
  if (totalNodes === 0) return fail("The process has no flow nodes (events, tasks or gateways).");

  return ok({ processes, issues, warnings, skipped: [...skipped] });
}

/** Connected components, used to spread unrelated fragments instead of stacking them. */
function components(process: BpmnProcess): string[][] {
  const adjacency = new Map<string, Set<string>>();
  process.nodes.forEach((node) => adjacency.set(node.id, new Set()));
  process.flows.forEach((flow) => {
    adjacency.get(flow.from)?.add(flow.to);
    adjacency.get(flow.to)?.add(flow.from);
  });
  const seen = new Set<string>();
  const groups: string[][] = [];
  for (const node of process.nodes) {
    if (seen.has(node.id)) continue;
    const stack = [node.id];
    const group: string[] = [];
    while (stack.length) {
      const id = stack.pop()!;
      if (seen.has(id)) continue;
      seen.add(id);
      group.push(id);
      for (const next of adjacency.get(id) ?? []) if (!seen.has(next)) stack.push(next);
    }
    groups.push(group);
  }
  return groups;
}

export type BpmnBox = { id: string; kind: BpmnNodeKind; name: string; x: number; y: number; w: number; h: number };
export type BpmnLayout = { boxes: Map<string, BpmnBox>; width: number; height: number; columns: number };

const GAP_X = 84;
const GAP_Y = 34;
const TASK_W = 132;
const TASK_H = 58;
const EVENT = 38;
const GATEWAY = 46;

function sizeOf(kind: BpmnNodeKind): { w: number; h: number } {
  if (kind === "startEvent" || kind === "endEvent") return { w: EVENT, h: EVENT };
  if (GATEWAY_KINDS.includes(kind)) return { w: GATEWAY, h: GATEWAY };
  if (kind === "subProcess") return { w: TASK_W, h: TASK_H + 12 };
  return { w: TASK_W, h: TASK_H };
}

/** Layer each connected component left to right along its flows. */
export function layoutBpmn(process: BpmnProcess): BpmnLayout {
  const boxes = new Map<string, BpmnBox>();
  const byId = new Map(process.nodes.map((node) => [node.id, node]));
  let cursorX = 26;
  let maxHeight = 240;
  let columns = 0;

  for (const group of components(process)) {
    const members = new Set(group);
    const outgoing = new Map<string, string[]>();
    group.forEach((id) => outgoing.set(id, []));
    process.flows.forEach((flow) => {
      if (members.has(flow.from) && members.has(flow.to)) outgoing.get(flow.from)!.push(flow.to);
    });

    // Longest-path layering; a back edge (loop) does not push its source back.
    const depth = new Map<string, number>(group.map((id) => [id, 0]));
    for (let pass = 0; pass < group.length + 2; pass += 1) {
      let changed = false;
      for (const id of group) {
        for (const target of outgoing.get(id) ?? []) {
          const candidate = depth.get(id)! + 1;
          if (candidate > depth.get(target)! && candidate < group.length + 2) {
            depth.set(target, candidate);
            changed = true;
          }
        }
      }
      if (!changed) break;
    }

    const layerCount = Math.max(...depth.values()) + 1;
    columns = Math.max(columns, layerCount);
    const layers: string[][] = Array.from({ length: layerCount }, () => []);
    group.forEach((id) => layers[depth.get(id)!].push(id));

    const columnWidths = layers.map((layer) =>
      Math.max(...layer.map((id) => sizeOf(byId.get(id)!.kind).w), 48),
    );
    let x = cursorX;
    const positionsX = columnWidths.map((width) => {
      const slot = x;
      x += width + GAP_X;
      return slot;
    });

    // Centre every layer on the tallest column so gateways line up visually.
    const columnHeights = layers.map((layer) =>
      layer.reduce((sum, id) => sum + sizeOf(byId.get(id)!.kind).h + GAP_Y, -GAP_Y),
    );
    const tallest = Math.max(...columnHeights);
    layers.forEach((layer, layerIndex) => {
      let y = 40 + (tallest - columnHeights[layerIndex]) / 2;
      for (const id of layer) {
        const node = byId.get(id)!;
        const { w, h } = sizeOf(node.kind);
        boxes.set(id, {
          id,
          kind: node.kind,
          name: node.name,
          x: positionsX[layerIndex],
          y,
          w,
          h,
        });
        y += h + GAP_Y;
      }
    });
    maxHeight = Math.max(maxHeight, tallest + 120);
    cursorX = x + 30;
  }

  return { boxes, width: Math.max(cursorX, 420), height: Math.max(maxHeight, 240), columns };
}

function gatewayGlyph(kind: BpmnNodeKind, box: BpmnBox): string {
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h / 2;
  const r = box.w / 2;
  const diamond = `M ${n2(cx)} ${n2(cy - r)} L ${n2(cx + r)} ${n2(cy)} L ${n2(cx)} ${n2(cy + r)} L ${n2(cx - r)} ${n2(cy)} Z`;
  const shape = `<path d="${diamond}" fill="#fffbeb" stroke="#b45309" stroke-width="1.6"/>`;
  if (kind === "exclusiveGateway") {
    const s = r * 0.42;
    return shape + lineNode(cx - s, cy - s, cx + s, cy + s, { stroke: "#b45309", width: 1.8 }) +
      lineNode(cx - s, cy + s, cx + s, cy - s, { stroke: "#b45309", width: 1.8 });
  }
  if (kind === "parallelGateway") {
    const s = r * 0.45;
    return shape + lineNode(cx - s, cy, cx + s, cy, { stroke: "#b45309", width: 1.8 }) +
      lineNode(cx, cy - s, cx, cy + s, { stroke: "#b45309", width: 1.8 });
  }
  if (kind === "inclusiveGateway") {
    return shape + `<circle cx="${n2(cx)}" cy="${n2(cy)}" r="${n2(r * 0.4)}" fill="none" stroke="#b45309" stroke-width="1.6"/>`;
  }
  return shape + `<circle cx="${n2(cx)}" cy="${n2(cy)}" r="${n2(r * 0.4)}" fill="none" stroke="#b45309" stroke-width="1.6"/>` +
    lineNode(cx - r * 0.4, cy - r * 0.4, cx + r * 0.4, cy + r * 0.4, { stroke: "#b45309", width: 1.4 });
}

function truncate(value: string, max: number): string {
  return value.length <= max ? value : `${value.slice(0, max - 1)}…`;
}

/** Draw the process with BPMN glyphs and orthogonal sequence flows. */
export function renderBpmnSvg(process: BpmnProcess, options: { title?: string } = {}): string {
  const layout = layoutBpmn(process);
  const parts: string[] = [arrowMarker("#374151")];

  for (const flow of process.flows) {
    const from = layout.boxes.get(flow.from);
    const to = layout.boxes.get(flow.to);
    if (!from || !to) continue;
    const start = { x: from.x + from.w, y: from.y + from.h / 2 };
    const end = { x: to.x, y: to.y + to.h / 2 };
    let path: string;
    if (end.x > start.x) {
      const midX = (start.x + end.x) / 2;
      path = `M ${n2(start.x)} ${n2(start.y)} L ${n2(midX)} ${n2(start.y)} L ${n2(midX)} ${n2(end.y)} L ${n2(end.x)} ${n2(end.y)}`;
    } else {
      // Back edge (loop): drop below the row and return to the left side.
      const bottom = Math.max(from.y + from.h, to.y + to.h) + 26;
      path =
        `M ${n2(start.x)} ${n2(start.y)} L ${n2(start.x + 18)} ${n2(start.y)} L ${n2(start.x + 18)} ${n2(bottom)} ` +
        `L ${n2(to.x - 18)} ${n2(bottom)} L ${n2(to.x - 18)} ${n2(end.y)} L ${n2(end.x)} ${n2(end.y)}`;
    }
    parts.push(`<path d="${path}" fill="none" stroke="#374151" stroke-width="1.3" marker-end="url(#arrow-374151)"/>`);
    if (flow.name) {
      const labelX = end.x > start.x ? (start.x + end.x) / 2 : start.x + 24;
      const labelY = end.x > start.x ? (start.y + end.y) / 2 - 6 : Math.max(from.y + from.h, to.y + to.h) + 20;
      parts.push(textNode(labelX, labelY, flow.name, { size: 10, fill: "#4b5563", anchor: "middle" }));
    }
  }

  for (const box of layout.boxes.values()) {
    if (box.kind === "startEvent") {
      parts.push(`<circle cx="${n2(box.x + box.w / 2)}" cy="${n2(box.y + box.h / 2)}" r="${box.w / 2}" fill="#dcfce7" stroke="#15803d" stroke-width="1.6"/>`);
    } else if (box.kind === "endEvent") {
      parts.push(`<circle cx="${n2(box.x + box.w / 2)}" cy="${n2(box.y + box.h / 2)}" r="${box.w / 2}" fill="#fee2e2" stroke="#b91c1c" stroke-width="3"/>`);
    } else if (GATEWAY_KINDS.includes(box.kind)) {
      parts.push(gatewayGlyph(box.kind, box));
    } else {
      const dashed = box.kind === "subProcess" ? ' stroke-dasharray="5 3"' : "";
      parts.push(rectNode(box.x, box.y, box.w, box.h, { fill: "#eff6ff", stroke: "#1d4ed8", radius: 8 }) + dashed);
      const icon = box.kind === "userTask" ? "👤 " : box.kind === "serviceTask" ? "⚙ " : "";
      parts.push(
        textNode(box.x + box.w / 2, box.y + box.h / 2 + 4, truncate(`${icon}${box.name}`, 20), {
          size: 11.5,
          anchor: "middle",
        }),
      );
    }
  }

  const gatewayCount = [...layout.boxes.values()].filter((box) => GATEWAY_KINDS.includes(box.kind)).length;
  const footer = `${process.name} · ${process.nodes.length} nodes · ${process.flows.length} flows · ${gatewayCount} gateways`;
  parts.push(textNode(16, layout.height - 10, footer, { size: 10, fill: "#6b7280" }));

  return svgDoc(parts.join(""), {
    width: Math.round(layout.width),
    height: Math.round(layout.height),
    title: options.title ?? `BPMN process ${process.name}`,
  });
}

/** Text report: issues, warnings, skipped features and an element listing. */
export function formatBpmnReport(model: BpmnModel): string {
  const lines: string[] = [];
  for (const process of model.processes) {
    lines.push(`Process "${process.name}" (${process.id})`);
    for (const node of process.nodes) lines.push(`  [${nodeKindLabel(node.kind)}] ${node.name} (${node.id})`);
    for (const flow of process.flows) {
      const label = flow.name ? ` "${flow.name}"` : "";
      lines.push(`  ${flow.from} → ${flow.to}${label}`);
    }
  }
  if (model.issues.length) {
    lines.push("", `Problems (${model.issues.length}):`);
    model.issues.forEach((issue) => lines.push(`  ✗ ${issue}`));
  }
  if (model.warnings.length) {
    lines.push("", `Warnings (${model.warnings.length}):`);
    model.warnings.forEach((warning) => lines.push(`  ! ${warning}`));
  }
  if (model.skipped.length) lines.push("", `Not drawn by this preview: ${model.skipped.join(", ")}.`);
  return lines.join("\n");
}

export const BPMN_NOTES =
  "Only the diagram-relevant subset is read: flow nodes and sequence flows. Collaboration, pools, boundary " +
  "events and DI coordinates are reported as skipped rather than silently dropped.";

/** Re-exported for the PDF exporter, which draws the same boxes. */
export { escapeXml, localName };
