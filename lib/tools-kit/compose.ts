/**
 * docker-compose.yml: parse it, then complain about the things that actually
 * bite — an image without a tag, a volume that is not declared, a depends_on
 * pointing at a service that no longer exists.
 */

import { load as loadYaml } from "js-yaml";

export type Severity = "error" | "warning" | "note";

export type Finding = {
  severity: Severity;
  where: string;
  message: string;
};

export type ComposeSummary = {
  services: { name: string; image: string; build: string; ports: string[]; dependsOn: string[] }[];
  networks: string[];
  volumes: string[];
  hasVersion: boolean;
  findings: Finding[];
};

const RESTART_POLICIES = ["no", "always", "on-failure", "unless-stopped"];

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

/** Parse the YAML into a single document, or explain why not. */
export function parseCompose(text: string): { ok: true; doc: Record<string, unknown> } | { ok: false; issues: string[] } {
  if (!text.trim()) return { ok: false, issues: ["先贴一份 docker-compose.yml。"] };
  let parsed: unknown;
  try {
    parsed = loadYaml(text, { json: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "YAML 无法解析";
    return { ok: false, issues: [message.split("\n")[0]] };
  }
  if (!isRecord(parsed)) return { ok: false, issues: ["顶层不是映射（key: value）。"] };
  return { ok: true, doc: parsed };
}

/** Walk the file and collect findings plus a short structural summary. */
export function validateCompose(doc: Record<string, unknown>): ComposeSummary {
  const findings: Finding[] = [];
  const services = isRecord(doc.services) ? doc.services : null;
  const networks = isRecord(doc.networks) ? Object.keys(doc.networks) : [];
  const volumes = isRecord(doc.volumes) ? Object.keys(doc.volumes) : [];
  const declaredNetworks = new Set(networks);
  const declaredVolumes = new Set(volumes);

  if (doc.version !== undefined) {
    findings.push({
      severity: "note", where: "top-level",
      message: "version 字段在 Compose v2 已经废弃，可以删掉；留着会被新版 CLI 警告。",
    });
  }
  if (!services) {
    findings.push({ severity: "error", where: "top-level", message: "没有 services，这份文件起不了任何容器。" });
  }
  if (networks.some((name) => name === "default")) {
    findings.push({ severity: "note", where: "networks", message: "default 网络是隐式的，显式声明只会覆盖它的默认配置。" });
  }

  const summary: ComposeSummary["services"] = [];
  const names = services ? Object.keys(services) : [];

  for (const name of names) {
    const raw = services?.[name];
    const where = `services.${name}`;
    if (!isRecord(raw)) {
      findings.push({ severity: "error", where, message: "服务定义不是一个映射。" });
      continue;
    }

    const image = typeof raw.image === "string" ? raw.image : "";
    const build = typeof raw.build === "string" ? raw.build : isRecord(raw.build) ? String(raw.build.context ?? "") : "";
    const ports = asArray(raw.ports).map((port) => String(port));
    const dependsOn = isRecord(raw.depends_on)
      ? Object.keys(raw.depends_on)
      : asArray(raw.depends_on).map((entry) => String(entry));

    if (!image && !build) {
      findings.push({ severity: "error", where, message: "既没有 image 也没有 build，容器没有东西可跑。" });
    }
    if (image) {
      const withoutDigest = image.split("@")[0];
      const lastColon = withoutDigest.lastIndexOf(":");
      const hasTag = lastColon > withoutDigest.lastIndexOf("/");
      if (!hasTag && !image.includes("@")) {
        findings.push({ severity: "warning", where: `${where}.image`, message: `镜像 ${image} 没有 tag，默认取 latest，重建时会换版本。` });
      } else if (/(^|\/)latest(:|$)|:latest$/.test(image)) {
        findings.push({ severity: "warning", where: `${where}.image`, message: "显式用了 latest，回滚时找不到原来的镜像。" });
      }
    }
    if (image && build) {
      findings.push({ severity: "note", where, message: "同时写了 image 和 build：构建出的镜像会用 image 的名字打标签。" });
    }

    for (const port of ports) {
      const body = port.split("/")[0];
      const parts = body.split(":");
      if (parts.length === 1 && /^\d+$/.test(parts[0])) {
        findings.push({ severity: "note", where: `${where}.ports`, message: `端口 ${port} 只写了容器端口，宿主机会随机分配。` });
      }
      if (parts.length >= 2) {
        const host = parts[parts.length - 2];
        const container = parts[parts.length - 1];
        if (host && container && host === container) {
          findings.push({ severity: "note", where: `${where}.ports`, message: `端口 ${port} 宿主与容器相同，多实例时第二份会启动失败。` });
        }
        if (host === "0.0.0.0" || host === "") {
          findings.push({ severity: "warning", where: `${where}.ports`, message: `端口 ${port} 监听所有网卡，局域网可访问。` });
        }
      }
      if (!/^\d+$/.test(parts[parts.length - 1] ?? "")) {
        findings.push({ severity: "error", where: `${where}.ports`, message: `端口 ${port} 的容器端口不是数字。` });
      }
    }

    for (const dependency of dependsOn) {
      if (!names.includes(dependency)) {
        findings.push({ severity: "error", where: `${where}.depends_on`, message: `依赖的 ${dependency} 不在 services 里。` });
      }
    }

    if (typeof raw.restart === "string") {
      const policy = raw.restart.split(":")[0];
      if (!RESTART_POLICIES.includes(policy)) {
        findings.push({ severity: "error", where: `${where}.restart`, message: `restart 只能是 ${RESTART_POLICIES.join(" / ")}。` });
      }
    } else if (raw.restart === undefined) {
      findings.push({ severity: "note", where: `${where}.restart`, message: "没有 restart 策略，进程退出后容器就停在那里。" });
    }

    if (Array.isArray(raw.environment)) {
      findings.push({ severity: "note", where: `${where}.environment`, message: "environment 用了列表写法，改成映射更容易看出哪个变量没赋值。" });
    }
    if (isRecord(raw.environment)) {
      for (const [key, value] of Object.entries(raw.environment)) {
        if (value === null || value === undefined || value === "") {
          findings.push({ severity: "warning", where: `${where}.environment.${key}`, message: "值为空，容器里会是空字符串而不是未设置。" });
        }
      }
    }

    const serviceNetworks = isRecord(raw.networks) ? Object.keys(raw.networks) : asArray(raw.networks).map((entry) => String(entry));
    for (const network of serviceNetworks) {
      if (!declaredNetworks.has(network)) {
        findings.push({ severity: "error", where: `${where}.networks`, message: `网络 ${network} 没有在顶层 networks 声明。` });
      }
    }
    if (typeof raw.network_mode === "string" && serviceNetworks.length) {
      findings.push({ severity: "error", where, message: "network_mode 和 networks 同时出现，compose 会拒绝启动。" });
    }

    for (const mount of asArray(raw.volumes).map((entry) => String(entry))) {
      if (mount.startsWith(".") || mount.startsWith("/") || mount.startsWith("~")) continue;
      const source = mount.split(":")[0];
      if (source && !declaredVolumes.has(source)) {
        findings.push({ severity: "error", where: `${where}.volumes`, message: `卷 ${source} 没有在顶层 volumes 声明。` });
      }
    }

    if (raw.privileged === true) {
      findings.push({ severity: "warning", where: `${where}.privileged`, message: "privileged 等于把宿主机交给容器，除非确实需要否则去掉。" });
    }
    if (typeof raw.container_name === "string") {
      findings.push({ severity: "note", where: `${where}.container_name`, message: "固定 container_name 会阻止同一项目扩容到多副本。" });
    }
    if (isRecord(raw.healthcheck) && raw.healthcheck.disable === true) {
      findings.push({ severity: "note", where: `${where}.healthcheck`, message: "健康检查被禁用，depends_on 的 condition 就失去意义。" });
    }

    summary.push({ name, image, build, ports, dependsOn });
  }

  for (const volumeName of declaredVolumes) {
    const used = summary.some((service) => asArray((services?.[service.name] as Record<string, unknown>)?.volumes).some((mount) => String(mount).split(":")[0] === volumeName));
    if (!used) {
      findings.push({ severity: "note", where: `volumes.${volumeName}`, message: "声明了这个卷但没有服务挂载它。" });
    }
  }

  const order: Record<Severity, number> = { error: 0, warning: 1, note: 2 };
  findings.sort((a, b) => order[a.severity] - order[b.severity] || a.where.localeCompare(b.where));

  return { services: summary, networks, volumes, hasVersion: doc.version !== undefined, findings };
}

/** One-line-per-service portrait used by the page header. */
export function summarizeCompose(summary: ComposeSummary): string {
  const errors = summary.findings.filter((finding) => finding.severity === "error").length;
  const warnings = summary.findings.filter((finding) => finding.severity === "warning").length;
  const notes = summary.findings.filter((finding) => finding.severity === "note").length;
  return `${summary.services.length} 个服务，${summary.networks.length} 个网络，${summary.volumes.length} 个卷 · ${errors} 错误 / ${warnings} 警告 / ${notes} 建议`;
}
