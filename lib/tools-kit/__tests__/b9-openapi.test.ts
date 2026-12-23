import { describe, expect, it } from "vitest";
import { diffSpecs, listOperations, parseSpec, summarize, toTypeScript, tsType } from "../openapi";

const base = {
  openapi: "3.1.0",
  info: { title: "Orders API", version: "1.2.0" },
  servers: [{ url: "https://api.example.com/v1" }],
  paths: {
    "/orders": {
      get: {
        operationId: "listOrders",
        summary: "List orders",
        tags: ["orders"],
        parameters: [{ name: "limit", in: "query", required: false, schema: { type: "integer" } }],
        responses: {
          "200": {
            description: "ok",
            content: { "application/json": { schema: { type: "array", items: { $ref: "#/components/schemas/Order" } } } },
          },
        },
      },
      post: {
        operationId: "createOrder",
        summary: "Create order",
        tags: ["orders"],
        requestBody: {
          required: true,
          content: { "application/json": { schema: { $ref: "#/components/schemas/Order" } } },
        },
        responses: { "201": { description: "created", content: { "application/json": { schema: { $ref: "#/components/schemas/Order" } } } } },
      },
    },
    "/orders/{id}": {
      delete: {
        operationId: "deleteOrder",
        deprecated: true,
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        responses: { "204": { description: "gone" }, "404": { description: "missing" } },
      },
    },
  },
  components: {
    schemas: {
      Order: {
        type: "object",
        required: ["id", "total"],
        properties: {
          id: { type: "string" },
          total: { type: "number" },
          status: { type: "string", enum: ["new", "paid", "shipped"] },
          items: { type: "array", items: { type: "string" } },
          note: { type: "string", nullable: true },
        },
      },
    },
  },
};

describe("openapi parse and summarize", () => {
  it("rejects empty, YAML and malformed input", () => {
    expect(parseSpec("").ok).toBe(false);
    expect(parseSpec("openapi: 3.0.0").ok).toBe(false);
    expect(parseSpec("{ not json }").ok).toBe(false);
    expect(parseSpec('{"paths":{}}').ok).toBe(false);
  });

  it("reads the document shape", () => {
    const parsed = parseSpec(JSON.stringify(base));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const report = summarize(parsed.spec);
    expect(report.kind).toBe("OpenAPI 3");
    expect(report.title).toBe("Orders API");
    expect(report.paths).toBe(2);
    expect(report.operations).toBe(3);
    expect(report.schemas).toBe(1);
    expect(report.servers).toEqual(["https://api.example.com/v1"]);
    expect(report.tags).toEqual(["orders"]);
    expect(report.deprecated).toBe(1);
    expect(report.issues).toEqual([]);
  });

  it("flags missing operationIds and a missing servers block", () => {
    const spec = {
      openapi: "3.0.3",
      info: { title: "Tiny" },
      paths: { "/ping": { get: { responses: { "200": { description: "pong" } } } } },
    };
    const parsed = parseSpec(JSON.stringify(spec));
    if (!parsed.ok) throw new Error("parse failed");
    const report = summarize(parsed.spec);
    expect(report.issues.some((issue) => issue.includes("servers"))).toBe(true);
    expect(report.issues.some((issue) => issue.includes("operationId"))).toBe(true);
  });

  it("lists operations with their parameters", () => {
    const parsed = parseSpec(JSON.stringify(base));
    if (!parsed.ok) throw new Error("parse failed");
    const operations = listOperations(parsed.spec);
    const remove = operations.find((operation) => operation.operationId === "deleteOrder");
    expect(remove?.deprecated).toBe(true);
    expect(remove?.parameters[0]).toMatchObject({ name: "id", location: "path", required: true, type: "string" });
    const create = operations.find((operation) => operation.operationId === "createOrder");
    expect(create?.requiredBody).toBe(true);
    expect(create?.responses.map((response) => response.code)).toEqual(["201"]);
  });
});

describe("openapi diff", () => {
  const parsed = parseSpec(JSON.stringify(base));
  if (!parsed.ok) throw new Error("fixture failed");
  const original = parsed.spec;

  it("reports no changes against itself", () => {
    const diff = diffSpecs(original, original);
    expect(diff.changes).toEqual([]);
    expect(diff.note).toContain("没有差异");
  });

  it("flags a removed operation as breaking", () => {
    const next = JSON.parse(JSON.stringify(base));
    delete next.paths["/orders/{id}"];
    const diff = diffSpecs(original, next);
    const removed = diff.changes.find((change) => change.kind === "removed" && change.target.includes("DELETE"));
    expect(removed?.breaking).toBe(true);
    expect(diff.breaking).toBeGreaterThan(0);
  });

  it("flags a new required parameter and a narrowed schema", () => {
    const next = JSON.parse(JSON.stringify(base));
    next.paths["/orders"].get.parameters.push({ name: "cursor", in: "query", required: true, schema: { type: "string" } });
    next.components.schemas.Order.required.push("status");
    next.components.schemas.Order.properties.total.type = "string";
    const diff = diffSpecs(original, next);
    expect(diff.changes.some((change) => change.target.includes("参数 cursor") && change.breaking)).toBe(true);
    expect(diff.changes.some((change) => change.target.includes("Order.status") && change.detail.includes("必填"))).toBe(true);
    expect(diff.changes.some((change) => change.target.includes("Order.total") && change.detail.includes("number → string"))).toBe(true);
  });

  it("treats a dropped response code as breaking", () => {
    const next = JSON.parse(JSON.stringify(base));
    delete next.paths["/orders/{id}"].delete.responses["404"];
    const diff = diffSpecs(original, next);
    expect(diff.changes.some((change) => change.target.includes("响应 404") && change.breaking)).toBe(true);
  });
});

describe("openapi to typescript", () => {
  it("maps primitive, array, enum, ref and nullable shapes", () => {
    expect(tsType({ type: "string" })).toBe("string");
    expect(tsType({ type: "integer" })).toBe("number");
    expect(tsType({ type: "array", items: { type: "string" } })).toBe("string[]");
    expect(tsType({ type: "string", enum: ["a", "b"] })).toBe('"a" | "b"');
    expect(tsType({ $ref: "#/components/schemas/Order" })).toBe("Order");
    expect(tsType({ type: "string", nullable: true })).toBe("string | null");
    expect(tsType({ type: "object", additionalProperties: { type: "number" } })).toBe("Record<string, number>");
    expect(tsType({ oneOf: [{ type: "string" }, { type: "number" }] })).toBe("string | number");
  });

  it("emits interfaces and both request and response types", () => {
    const parsed = parseSpec(JSON.stringify(base));
    if (!parsed.ok) throw new Error("parse failed");
    const ts = toTypeScript(parsed.spec);
    expect(ts).toContain("export interface Order {");
    expect(ts).toContain("id: string;");
    expect(ts).toContain("total: number;");
    expect(ts).toContain('status?: "new" | "paid" | "shipped";');
    expect(ts).toContain("items?: string[];");
    expect(ts).toContain("note?: string | null;");
    expect(ts).toContain("export type createOrderRequest = Order;");
    expect(ts).toContain("export type listOrdersResult = Order[];");
    expect(ts).toContain("export type deleteOrderResult = void;");
  });

  it("can leave the operation aliases out", () => {
    const parsed = parseSpec(JSON.stringify(base));
    if (!parsed.ok) throw new Error("parse failed");
    const ts = toTypeScript(parsed.spec, { operations: false });
    expect(ts).toContain("export interface Order {");
    expect(ts).not.toContain("listOrdersResult");
  });

  it("honours the type-alias form", () => {
    const parsed = parseSpec(JSON.stringify(base));
    if (!parsed.ok) throw new Error("parse failed");
    const ts = toTypeScript(parsed.spec, { interfaces: false });
    expect(ts).toContain("export type Order = {");
    expect(ts).not.toContain("export interface Order {");
  });

  it("quotes property names that are not identifiers", () => {
    const spec = {
      openapi: "3.0.0",
      info: { title: "Odd" },
      paths: {},
      components: { schemas: { Odd: { type: "object", properties: { "x-id": { type: "string" }, "2fa": { type: "boolean" } } } } },
    };
    const parsed = parseSpec(JSON.stringify(spec));
    if (!parsed.ok) throw new Error("parse failed");
    const ts = toTypeScript(parsed.spec);
    expect(ts).toContain('"x-id"?: string;');
    expect(ts).toContain('"2fa"?: boolean;');
  });
});
