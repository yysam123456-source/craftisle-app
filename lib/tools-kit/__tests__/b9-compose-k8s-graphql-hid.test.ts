import { describe, expect, it } from "vitest";
import { parseCompose, summarizeCompose, validateCompose } from "../compose";
import { parseManifests, reviewManifests, summarizeK8s } from "../k8s";
import { auditSchema, baseTypeName, parseSdl, summarizeSchema, tokenizeSdl } from "../graphql";
import { decodeHid, usageName, usagePageName } from "../hid";

const COMPOSE = `services:
  web:
    image: nginx
    ports:
      - "8080:80"
      - "9000"
    volumes:
      - data:/var/cache
      - ./conf:/etc/nginx/conf.d
    depends_on:
      - api
    restart: always
  api:
    build: ./api
    environment:
      PORT: "3000"
      TOKEN: ""
    networks:
      - backend
    network_mode: host
volumes:
  data: {}
  spare: {}
networks:
  backend: {}
`;

describe("docker compose", () => {
  it("rejects empty and invalid YAML", () => {
    expect(parseCompose("").ok).toBe(false);
    expect(parseCompose("services: [").ok).toBe(false);
    expect(parseCompose("- a\n- b").ok).toBe(false);
  });

  it("summarises services, networks and volumes", () => {
    const parsed = parseCompose(COMPOSE);
    if (!parsed.ok) throw new Error("parse failed");
    const summary = validateCompose(parsed.doc);
    expect(summary.services.map((service) => service.name)).toEqual(["web", "api"]);
    expect(summary.networks).toEqual(["backend"]);
    expect(summary.volumes).toEqual(["data", "spare"]);
    expect(summary.hasVersion).toBe(false);
    expect(summarizeCompose(summary)).toContain("2 个服务");
  });

  it("flags an untagged image, a random host port and an empty env value", () => {
    const parsed = parseCompose(COMPOSE);
    if (!parsed.ok) throw new Error("parse failed");
    const { findings } = validateCompose(parsed.doc);
    expect(findings.some((finding) => finding.where === "services.web.image" && finding.message.includes("没有 tag"))).toBe(true);
    expect(findings.some((finding) => finding.where === "services.web.ports" && finding.message.includes("随机分配"))).toBe(true);
    expect(findings.some((finding) => finding.where === "services.api.environment.TOKEN" && finding.severity === "warning")).toBe(true);
  });

  it("flags network_mode together with networks, and an unused volume", () => {
    const parsed = parseCompose(COMPOSE);
    if (!parsed.ok) throw new Error("parse failed");
    const { findings } = validateCompose(parsed.doc);
    expect(findings.some((finding) => finding.message.includes("network_mode 和 networks"))).toBe(true);
    expect(findings.some((finding) => finding.where === "volumes.spare")).toBe(true);
  });

  it("flags a depends_on that points nowhere and a missing restart policy", () => {
    const doc = {
      services: {
        web: { image: "nginx:1.27", depends_on: ["cache"] },
        api: { image: "node:20", restart: "sometimes" },
      },
    };
    const { findings } = validateCompose(doc);
    expect(findings.some((finding) => finding.message.includes("依赖的 cache"))).toBe(true);
    expect(findings.some((finding) => finding.where === "services.web.restart" && finding.severity === "note")).toBe(true);
    expect(findings.some((finding) => finding.where === "services.api.restart" && finding.severity === "error")).toBe(true);
    expect(findings.some((finding) => finding.where === "top-level" && finding.message.includes("services"))).toBe(false);
  });
});

const K8S = `apiVersion: apps/v1
kind: Deployment
metadata:
  name: web
spec:
  replicas: 1
  selector:
    matchLabels:
      app: web
  template:
    metadata:
      labels:
        app: api
    spec:
      containers:
        - name: web
          image: nginx:latest
          env:
            - name: DB_PASSWORD
              value: hunter2
---
apiVersion: v1
kind: Service
metadata:
  name: web
spec:
  ports:
    - port: 80
---
apiVersion: v1
kind: Namespace
metadata:
  name: prod
  namespace: prod
`;

describe("kubernetes manifests", () => {
  it("rejects empty input and non-object YAML", () => {
    expect(parseManifests("").ok).toBe(false);
    expect(parseManifests("apiVersion: [").ok).toBe(false);
    expect(parseManifests("# only a comment").ok).toBe(false);
  });

  it("splits multiple documents", () => {
    const parsed = parseManifests(K8S);
    if (!parsed.ok) throw new Error("parse failed");
    expect(parsed.docs).toHaveLength(3);
    const report = reviewManifests(parsed.docs);
    expect(report.manifests.map((manifest) => manifest.kind)).toEqual(["Deployment", "Service", "Namespace"]);
    expect(report.kinds).toEqual([
      { kind: "Deployment", count: 1 },
      { kind: "Namespace", count: 1 },
      { kind: "Service", count: 1 },
    ]);
    expect(summarizeK8s(report)).toContain("3 个对象");
  });

  it("catches a selector that does not match the pod template", () => {
    const parsed = parseManifests(K8S);
    if (!parsed.ok) throw new Error("parse failed");
    const { findings } = reviewManifests(parsed.docs);
    expect(findings.some((finding) => finding.message.includes("app=web") && finding.severity === "error")).toBe(true);
  });

  it("catches latest, missing probes/limits and a plaintext secret", () => {
    const parsed = parseManifests(K8S);
    if (!parsed.ok) throw new Error("parse failed");
    const { findings } = reviewManifests(parsed.docs);
    expect(findings.some((finding) => finding.message.includes("latest"))).toBe(true);
    expect(findings.some((finding) => finding.message.includes("探针"))).toBe(true);
    expect(findings.some((finding) => finding.message.includes("resources"))).toBe(true);
    expect(findings.some((finding) => finding.message.includes("DB_PASSWORD"))).toBe(true);
  });

  it("catches namespace on a cluster-scoped kind and a Service without targetPort", () => {
    const parsed = parseManifests(K8S);
    if (!parsed.ok) throw new Error("parse failed");
    const { findings } = reviewManifests(parsed.docs);
    expect(findings.some((finding) => finding.where === "Namespace/prod" && finding.message.includes("集群级"))).toBe(true);
    expect(findings.some((finding) => finding.where === "Service/web" && finding.message.includes("targetPort"))).toBe(true);
  });
});

const SDL = `"""
A small schema.
"""
type Query {
  user(id: ID!): User
  search(term: String!, limit: Int = 10): [SearchResult!]!
}

interface Node {
  id: ID!
  name: String
}

type User implements Node {
  id: ID!
  email: String!
  posts(first: Int): [Post!]
}

type Post {
  id: ID!
  author: User
}

enum Role {
  ADMIN
  ADMIN
  VIEWER
}

union SearchResult = User | Post | Ghost

input UserFilter {
  role: Role
  missing: Nope
}
`;

describe("graphql sdl", () => {
  it("tokenises names, types and comments", () => {
    const tokens = tokenizeSdl("# note\ntype A { b: C! }");
    const values = tokens.map((token) => token.value);
    expect(values).toContain("type");
    expect(values).toContain("!");
    expect(values).not.toContain("#");
  });

  it("strips list and non-null markers", () => {
    expect(baseTypeName("[Post!]!")).toBe("Post");
    expect(baseTypeName("String")).toBe("String");
  });

  it("parses types, interfaces, enums, unions and inputs", () => {
    const parsed = parseSdl(SDL);
    if (!parsed.ok) throw new Error("parse failed");
    const names = parsed.schema.types.map((type) => type.name);
    expect(names).toContain("Query");
    expect(names).toContain("Node");
    expect(names).toContain("SearchResult");
    const user = parsed.schema.types.find((type) => type.name === "User");
    expect(user?.implements).toEqual(["Node"]);
    expect(user?.fields.find((field) => field.name === "posts")?.type).toBe("[Post!]");
    const search = parsed.schema.types.find((type) => type.name === "Query")?.fields.find((field) => field.name === "search");
    expect(search?.args.map((arg) => `${arg.name}:${arg.type}`)).toEqual(["term:String!", "limit:Int"]);
    expect(search?.args[1].defaultValue).toBe("10");
    const counts = summarizeSchema(parsed.schema);
    expect(counts.counts.find((entry) => entry.kind === "union")?.count).toBe(1);
    expect(counts.fields).toBeGreaterThan(5);
  });

  it("reports the mistakes", () => {
    const parsed = parseSdl(SDL);
    if (!parsed.ok) throw new Error("parse failed");
    const findings = auditSchema(parsed.schema);
    const messages = findings.map((finding) => finding.message).join("\n");
    expect(messages).toContain("缺少接口 Node 要求的字段 name");
    expect(messages).toContain("枚举值 ADMIN 重复");
    expect(messages).toContain("union 成员 Ghost 没有定义");
    expect(messages).toContain("引用了未定义的类型 Nope");
  });

  it("flags a schema with no Query type", () => {
    const parsed = parseSdl("type User { id: ID! }");
    if (!parsed.ok) throw new Error("parse failed");
    const findings = auditSchema(parsed.schema);
    expect(findings.some((finding) => finding.message.includes("没有 Query 根类型"))).toBe(true);
  });

  it("rejects empty input", () => {
    expect(parseSdl("   ").ok).toBe(false);
  });
});

const KEYBOARD = new Uint8Array([
  0x05, 0x01, 0x09, 0x06, 0xa1, 0x01,
  0x05, 0x07, 0x19, 0xe0, 0x29, 0xe7, 0x15, 0x00, 0x25, 0x01,
  0x75, 0x01, 0x95, 0x08, 0x81, 0x02,
  0x95, 0x01, 0x75, 0x08, 0x81, 0x01,
  0x95, 0x06, 0x75, 0x08, 0x15, 0x00, 0x25, 0x65, 0x05, 0x07,
  0x19, 0x00, 0x29, 0x65, 0x81, 0x00,
  0xc0,
]);

describe("hid descriptors", () => {
  it("names usage pages and usages", () => {
    expect(usagePageName(0x01)).toBe("Generic Desktop");
    expect(usagePageName(0xff00)).toBe("Vendor");
    expect(usageName(0x01, 0x30)).toContain("X");
    expect(usageName(0x09, 3)).toBe("Button 3");
    expect(usageName(0x0c, 0xe9)).toBe("Consumer:0xe9");
  });

  it("reads a keyboard descriptor into three input fields", () => {
    const decoded = decodeHid(KEYBOARD);
    expect(decoded.collections).toHaveLength(1);
    expect(decoded.collections[0].kind).toBe("Application");
    expect(decoded.fields).toHaveLength(3);
    const [modifiers, reserved, keys] = decoded.fields;
    expect(modifiers).toMatchObject({ bitOffset: 0, reportSize: 1, reportCount: 8, reportId: 0 });
    expect(modifiers.flags).toEqual(["Data", "Variable", "Absolute"]);
    expect(reserved).toMatchObject({ bitOffset: 8, flags: ["Constant"] });
    expect(keys).toMatchObject({ bitOffset: 16, reportSize: 8, reportCount: 6 });
    expect(decoded.reports).toHaveLength(1);
    expect(decoded.reports[0]).toMatchObject({ kind: "input", bits: 64, bytes: 8, fields: 3 });
    expect(decoded.findings).toEqual([]);
    expect(decoded.summary).toContain("最长的输入报告 64 位");
  });

  it("expands a usage minimum across the report count", () => {
    const decoded = decodeHid(KEYBOARD);
    expect(decoded.fields[0].usages[0]).toBe("Keyboard:0xe0");
    expect(decoded.fields[2].usages).toHaveLength(6);
    expect(decoded.fields[2].usages[0]).toBe("Keyboard:0x0");
  });

  it("tracks report ids separately", () => {
    const withId = new Uint8Array([0x05, 0x01, 0x09, 0x02, 0xa1, 0x01, 0x85, 0x02, 0x75, 0x08, 0x95, 0x01, 0x81, 0x02, 0xc0]);
    const decoded = decodeHid(withId);
    expect(decoded.reportIds).toEqual([2]);
    expect(decoded.reports[0].id).toBe(2);
  });

  it("reports a truncated descriptor", () => {
    const decoded = decodeHid(new Uint8Array([0x05]));
    expect(decoded.findings.some((finding) => finding.message.includes("中途结束"))).toBe(true);
    expect(decoded.fields).toEqual([]);
  });

  it("reports an unclosed collection", () => {
    const decoded = decodeHid(new Uint8Array([0x05, 0x01, 0xa1, 0x01]));
    expect(decoded.findings.some((finding) => finding.message.includes("没有 End Collection"))).toBe(true);
  });
});
