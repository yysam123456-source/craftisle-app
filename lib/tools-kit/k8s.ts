/**
 * Kubernetes YAML: parse a multi-document file, then check the things that keep
 * a manifest from being applied or from surviving a restart — missing limits,
 * no probes, selector that does not match its own pods, an image on latest.
 */

import { loadAll as loadAllYaml } from "js-yaml";

export type Severity = "error" | "warning" | "note";

export type Finding = { severity: Severity; where: string; message: string };

export type Manifest = {
  index: number;
  apiVersion: string;
  kind: string;
  name: string;
  namespace: string;
  labels: Record<string, string>;
};

export type K8sReport = {
  manifests: Manifest[];
  findings: Finding[];
  kinds: { kind: string; count: number }[];
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

const NAMESPACED = new Set([
  "Pod", "Deployment", "StatefulSet", "DaemonSet", "ReplicaSet", "Job", "CronJob",
  "Service", "ConfigMap", "Secret", "Ingress", "PersistentVolumeClaim", "ServiceAccount",
  "HorizontalPodAutoscaler", "NetworkPolicy", "Role", "RoleBinding",
]);
const CLUSTER_SCOPED = new Set([
  "Namespace", "Node", "PersistentVolume", "ClusterRole", "ClusterRoleBinding",
  "CustomResourceDefinition", "StorageClass", "PriorityClass", "IngressClass",
]);

/** Split a multi-document YAML file, skipping empty docs. */
export function parseManifests(text: string): { ok: true; docs: Record<string, unknown>[] } | { ok: false; issues: string[] } {
  if (!text.trim()) return { ok: false, issues: ["先贴一份 Kubernetes YAML（可以含多个 --- 分隔的文档）。"] };
  let parsed: unknown[];
  try {
    parsed = loadAllYaml(text, null, { json: true }) as unknown[];
  } catch (error) {
    const message = error instanceof Error ? error.message : "YAML 无法解析";
    return { ok: false, issues: [message.split("\n")[0]] };
  }
  const docs = parsed.filter((doc): doc is Record<string, unknown> => isRecord(doc));
  if (!docs.length) return { ok: false, issues: ["文件里没有可识别的对象（全是注释或空文档）。"] };
  return { ok: true, docs };
}

function containersOf(doc: Record<string, unknown>): Record<string, unknown>[] {
  const spec = isRecord(doc.spec) ? doc.spec : null;
  const podSpec = spec && isRecord(spec.template)
    ? (isRecord((spec.template as Record<string, unknown>).spec) ? ((spec.template as Record<string, unknown>).spec as Record<string, unknown>) : null)
    : isRecord(spec?.jobTemplate)
      ? null
      : spec;
  const containers = podSpec?.containers;
  return Array.isArray(containers) ? containers.filter(isRecord) : [];
}

function imageIssue(image: string): string | null {
  if (!image) return "容器没有 image。";
  if (image.includes("@sha256:")) return null;
  const name = image.split("/").pop() ?? image;
  if (!name.includes(":")) return `镜像 ${image} 没有 tag，默认 latest。`;
  if (name.endsWith(":latest")) return "镜像用了 latest，重启时可能换版本。";
  return null;
}

/** Check every document and summarise the set. */
export function reviewManifests(docs: Record<string, unknown>[]): K8sReport {
  const findings: Finding[] = [];
  const manifests: Manifest[] = [];
  const pushed = (severity: Severity, where: string, message: string) => findings.push({ severity, where, message });

  docs.forEach((doc, index) => {
    const apiVersion = typeof doc.apiVersion === "string" ? doc.apiVersion : "";
    const kind = typeof doc.kind === "string" ? doc.kind : "";
    const metadata = isRecord(doc.metadata) ? doc.metadata : {};
    const name = typeof metadata.name === "string" ? metadata.name : "";
    const namespace = typeof metadata.namespace === "string" ? metadata.namespace : "";
    const labels = isRecord(metadata.labels)
      ? Object.fromEntries(Object.entries(metadata.labels).map(([key, value]) => [key, String(value)]))
      : {};
    const where = kind && name ? `${kind}/${name}` : `document ${index + 1}`;

    manifests.push({ index, apiVersion, kind, name, namespace, labels });

    if (!apiVersion) pushed("error", where, "缺 apiVersion，kubectl 无法判断用哪个 API。");
    if (!kind) pushed("error", where, "缺 kind。");
    if (!name) pushed("error", where, "metadata.name 为空，apply 会报错。");
    if (NAMESPACED.has(kind) && !namespace) {
      pushed("note", where, "没写 namespace，会落在当前上下文的命名空间，换环境时容易装错地方。");
    }
    if (CLUSTER_SCOPED.has(kind) && namespace) {
      pushed("warning", where, `${kind} 是集群级资源，metadata.namespace 会被忽略。`);
    }
    if (!Object.keys(labels).length) pushed("note", where, "没有 labels，之后的查询和网络策略都少一个抓手。");

    if (kind === "Deployment" || kind === "StatefulSet" || kind === "DaemonSet" || kind === "ReplicaSet") {
      const spec = isRecord(doc.spec) ? doc.spec : {};
      const selector = isRecord(spec.selector) ? spec.selector : null;
      const matchLabels = selector && isRecord(selector.matchLabels) ? selector.matchLabels : null;
      const template = isRecord(spec.template) ? spec.template : null;
      const templateMeta = template && isRecord(template.metadata) ? template.metadata : null;
      const podLabels = templateMeta && isRecord(templateMeta.labels) ? templateMeta.labels : null;

      if (!selector) pushed("error", where, "spec.selector 是必填项。");
      if (!matchLabels) {
        pushed("error", where, "spec.selector.matchLabels 为空，控制器找不到自己的 Pod。");
      } else if (podLabels) {
        for (const [key, value] of Object.entries(matchLabels)) {
          if (String(podLabels[key]) !== String(value)) {
            pushed("error", where, `selector 要求 ${key}=${String(value)}，但 Pod 模板里是 ${String(podLabels[key])}，apply 会被拒绝。`);
          }
        }
      }
      if (!template) pushed("error", where, "缺 spec.template，没有 Pod 模板。");

      if (kind === "Deployment") {
        const replicas = spec.replicas;
        if (replicas === undefined) pushed("note", where, "没写 replicas，默认 1，滚动更新时会短暂无副本。");
        else if (typeof replicas === "number" && replicas === 1) {
          pushed("warning", where, "只有一个副本，节点维护时服务会中断。");
        } else if (typeof replicas === "number" && replicas === 0) {
          pushed("note", where, "replicas 为 0，这个 Deployment 不会跑任何 Pod。");
        }
        const strategy = isRecord(spec.strategy) ? spec.strategy : null;
        if (strategy && strategy.type === "Recreate") {
          pushed("note", where, "Recreate 策略会先杀掉旧 Pod 再起新的，更新期间服务断开。");
        }
      }
    }

    if (kind === "Service") {
      const spec = isRecord(doc.spec) ? doc.spec : {};
      const selector = isRecord(spec.selector) ? spec.selector : null;
      if (!selector && spec.type !== "ExternalName") {
        pushed("warning", where, "Service 没有 selector；只有手动维护 Endpoints 时才是这种写法。");
      }
      for (const port of Array.isArray(spec.ports) ? spec.ports.filter(isRecord) : []) {
        if (port.targetPort === undefined) pushed("error", where, "ports 里缺 targetPort，流量不知道转到容器哪个端口。");
        if (port.port === undefined) pushed("error", where, "ports 里缺 port。");
      }
    }

    if (kind === "CronJob") {
      const spec = isRecord(doc.spec) ? doc.spec : {};
      if (!spec.schedule) pushed("error", where, "CronJob 缺 spec.schedule。");
      if (spec.concurrencyPolicy === undefined) {
        pushed("note", where, "没写 concurrencyPolicy，默认 Allow，上一轮没跑完会叠着开下一轮。");
      }
      if (isRecord(spec.jobTemplate)) {
        const podSpec = isRecord(spec.jobTemplate.spec) ? spec.jobTemplate.spec : null;
        const template = podSpec && isRecord(podSpec.template) ? podSpec.template : null;
        const containers = template && isRecord(template.spec) && Array.isArray(template.spec.containers)
          ? template.spec.containers.filter(isRecord)
          : [];
        for (const container of containers) {
          const image = typeof container.image === "string" ? container.image : "";
          const issue = imageIssue(image);
          if (issue) pushed("warning", where, issue);
          if (isRecord(container.resources) === false) pushed("note", where, "任务容器没有 resources，跑起来会把节点资源吃满。");
        }
      }
    }

    const containers = containersOf(doc);
    for (const container of containers) {
      const containerName = typeof container.name === "string" ? container.name : "container";
      const image = typeof container.image === "string" ? container.image : "";
      const issue = imageIssue(image);
      if (issue) pushed("error", where, `${containerName}: ${issue}`);

      const resources = isRecord(container.resources) ? container.resources : null;
      if (!resources) {
        pushed("warning", where, `${containerName}: 没有 resources，调度器只能按空请求排队，节点容易过载。`);
      } else {
        if (!isRecord(resources.limits)) pushed("warning", where, `${containerName}: 没有 limits，容器可能吃光节点内存。`);
        if (!isRecord(resources.requests)) pushed("note", where, `${containerName}: 没有 requests，调度按 0 计算。`);
      }
      if (!container.readinessProbe && !container.livenessProbe) {
        pushed("warning", where, `${containerName}: 没有 readiness/liveness 探针，坏掉的进程仍然会收到流量。`);
      } else if (!container.readinessProbe) {
        pushed("note", where, `${containerName}: 只有 liveness，没有 readiness，启动慢时会被判定失败并杀掉。`);
      }

      const security = isRecord(container.securityContext) ? container.securityContext : null;
      if (security?.privileged === true) pushed("warning", where, `${containerName}: privileged 容器等于宿主机权限。`);
      if (security?.allowPrivilegeEscalation !== false) {
        pushed("note", where, `${containerName}: 没关 allowPrivilegeEscalation。`);
      }

      for (const env of Array.isArray(container.env) ? container.env.filter(isRecord) : []) {
        const envName = typeof env.name === "string" ? env.name : "";
        if (typeof env.value === "string" && /(PASSWORD|SECRET|TOKEN|API_KEY|PRIVATE_KEY)/i.test(envName)) {
          pushed("warning", where, `${containerName}: 环境变量 ${envName} 明文写在清单里，应该放进 Secret。`);
        }
      }
    }
  });

  const byKind = new Map<string, number>();
  for (const manifest of manifests) {
    const key = manifest.kind || "（无 kind）";
    byKind.set(key, (byKind.get(key) ?? 0) + 1);
  }
  const kinds = [...byKind.entries()].map(([kind, count]) => ({ kind, count })).sort((a, b) => b.count - a.count || a.kind.localeCompare(b.kind));

  const order: Record<Severity, number> = { error: 0, warning: 1, note: 2 };
  findings.sort((a, b) => order[a.severity] - order[b.severity] || a.where.localeCompare(b.where));

  return { manifests, findings, kinds };
}

/** Counts for the header line. */
export function summarizeK8s(report: K8sReport): string {
  const errors = report.findings.filter((finding) => finding.severity === "error").length;
  const warnings = report.findings.filter((finding) => finding.severity === "warning").length;
  const notes = report.findings.filter((finding) => finding.severity === "note").length;
  return `${report.manifests.length} 个对象 · ${errors} 错误 / ${warnings} 警告 / ${notes} 建议`;
}
