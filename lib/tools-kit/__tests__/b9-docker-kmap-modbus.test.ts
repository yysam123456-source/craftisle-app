import { describe, expect, it } from "vitest";
import { parseDockerfile, reviewDockerfile, summarize } from "../dockerfile";
import { dockerRunToCompose, tokenize } from "../docker-compose-convert";
import { grayGrid, minimize, parseCells } from "../karnaugh";
import { buildFrame, crc16, decodeModbus, parseHexBytes } from "../modbus";

describe("dockerfile", () => {
  it("joins continuations and keeps line numbers", () => {
    const source = ["# base", "FROM node:20-alpine AS build", "RUN npm ci \\", "  && npm run build", "FROM nginx:1.27"].join("\n");
    const instructions = parseDockerfile(source);
    expect(instructions.map((instruction) => instruction.keyword)).toEqual(["FROM", "RUN", "FROM"]);
    expect(instructions[1].line).toBe(3);
    expect(instructions[1].args).toContain("npm run build");
  });

  it("flags the expensive mistakes", () => {
    const source = [
      "FROM ubuntu",
      "WORKDIR /app",
      "ENV API_TOKEN=abc123",
      "RUN apt-get update",
      "RUN apt-get install -y curl",
      "ADD https://example.com/tool.tgz /tmp/tool.tgz",
      "CMD [\"bash\"]",
      "CMD [\"node\", \"server.js\"]",
    ].join("\n");
    const report = reviewDockerfile(source);
    const rules = report.findings.map((finding) => finding.rule);
    expect(rules).toContain("from-floating");
    expect(rules).toContain("secret-in-build");
    expect(rules).toContain("apt-split");
    expect(rules).toContain("apt-cache");
    expect(rules).toContain("add-url");
    expect(rules).toContain("multi-cmd");
    expect(rules).toContain("no-user");
    expect(report.findings.find((finding) => finding.rule === "secret-in-build")?.severity).toBe("error");
    expect(summarize(report)).toContain("1 个阶段");
  });

  it("accepts a tidy multi-stage file", () => {
    const source = [
      "FROM golang:1.23-alpine AS build",
      "WORKDIR /src",
      "COPY . .",
      "RUN go build -o /out/app",
      "FROM gcr.io/distroless/static:nonroot",
      "WORKDIR /app",
      "COPY --from=build /out/app /app/app",
      "USER nonroot",
      "HEALTHCHECK CMD [\"/app/app\", \"-ping\"]",
      "ENTRYPOINT [\"/app/app\"]",
    ].join("\n");
    const report = reviewDockerfile(source);
    expect(report.stages).toHaveLength(2);
    expect(report.stages[1].base).toBe("gcr.io/distroless/static");
    expect(report.flags.multiStage).toBe(true);
    expect(report.findings.filter((finding) => finding.severity === "error")).toHaveLength(0);
  });
});

describe("docker run to compose", () => {
  it("tokenises quotes", () => {
    expect(tokenize(`-e "A=hello world" --name app img:1`)).toEqual(["-e", "A=hello world", "--name", "app", "img:1"]);
  });

  it("converts ports, volumes, env and name", () => {
    const result = dockerRunToCompose(
      "docker run -d --name web -p 8080:80 -v /srv/site:/usr/share/nginx/html -e TZ=Asia/Shanghai --restart unless-stopped nginx:1.27"
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.image).toBe("nginx:1.27");
    expect(result.value.service).toBe("web");
    expect(result.value.detach).toBe(true);
    expect(result.value.ports).toEqual(["8080:80"]);
    expect(result.value.volumes).toEqual(["/srv/site:/usr/share/nginx/html"]);
    expect(result.value.yaml).toContain("image: nginx:1.27");
    expect(result.value.yaml).toContain("container_name: web");
    expect(result.value.yaml).toContain("restart: unless-stopped");
    expect(result.value.yaml).toContain("- 8080:80");
  });

  it("reports a missing tag and a tagless port", () => {
    const result = dockerRunToCompose("docker run -p 80 redis");
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.ports).toEqual(["80:80"]);
    expect(result.value.issues.some((issue) => issue.includes("标签"))).toBe(true);
  });

  it("rejects a line that is not docker run", () => {
    const result = dockerRunToCompose("docker ps -a");
    expect(result.ok).toBe(false);
  });
});

describe("karnaugh", () => {
  it("parses ranges and rejects out-of-range cells", () => {
    const parsed = parseCells("1,3,5-7,99", 16);
    expect(parsed.cells).toEqual([1, 3, 5, 6, 7]);
    expect(parsed.issues.some((issue) => issue.includes("99"))).toBe(true);
  });

  it("minimises a two variable XOR into two terms", () => {
    const result = minimize("1,2", "", 2);
    expect(result.terms.map((term) => term.expression).sort()).toEqual(["A'B", "AB'"]);
    expect(result.essential).toHaveLength(2);
  });

  it("reduces a three variable function", () => {
    const result = minimize("0,1,2,3", "", 3);
    expect(result.expression).toBe("A'");
    expect(result.terms).toHaveLength(1);
  });

  it("uses don't-care cells to simplify further", () => {
    const without = minimize("0,1", "", 2);
    const withDc = minimize("0,1", "3", 2);
    expect(without.terms.length).toBeGreaterThanOrEqual(withDc.terms.length);
    expect(withDc.expression).toBe("A'");
  });

  it("handles the constant-zero function", () => {
    const result = minimize("", "", 2);
    expect(result.expression).toBe("0");
    expect(result.issues.some((issue) => issue.includes("恒为 0"))).toBe(true);
  });

  it("builds a Gray-code grid", () => {
    expect(grayGrid(2)).toEqual([[0, 1], [2, 3]]);
    expect(grayGrid(4)).toEqual([[0, 1, 3, 2], [4, 5, 7, 6], [12, 13, 15, 14], [8, 9, 11, 10]]);
  });
});

describe("modbus", () => {
  it("computes the standard CRC", () => {
    expect(crc16(new Uint8Array([0x01, 0x03, 0x00, 0x00, 0x00, 0x0a]))).toBe(0xcdc5);
  });

  it("builds a frame whose CRC the decoder accepts", () => {
    const frame = buildFrame("01 03 00 00 00 0A");
    expect(frame.hex).toBe("01 03 00 00 00 0A C5 CD");
    expect([...frame.bytes]).toHaveLength(8);
  });

  it("decodes a read request", () => {
    const decoded = decodeModbus("01 03 00 00 00 0A C5 CD");
    expect(decoded.ok).toBe(true);
    if (!decoded.ok) throw new Error(decoded.issues.join("; "));
    expect(decoded.slave).toBe(1);
    expect(decoded.function).toBe(0x03);
    expect(decoded.role).toBe("request");
    expect(decoded.crc.ok).toBe(true);
    expect(decoded.fields.find((field) => field.label === "数量")?.value).toBe("10");
  });

  it("decodes a register response", () => {
    const frame = buildFrame("01 03 04 00 64 01 2C");
    const decoded = decodeModbus(frame.hex);
    if (!decoded.ok) throw new Error(decoded.issues.join("; "));
    expect(decoded.role).toBe("response");
    expect(decoded.fields.find((field) => field.label === "寄存器值（十进制）")?.value).toBe("100, 300");
  });

  it("explains exception responses", () => {
    const frame = buildFrame("01 83 02");
    const decoded = decodeModbus(frame.hex);
    if (!decoded.ok) throw new Error(decoded.issues.join("; "));
    expect(decoded.role).toBe("exception");
    expect(decoded.fields.find((field) => field.label === "异常码")?.value).toContain("非法数据地址");
  });

  it("catches a bad CRC and short frames", () => {
    const decoded = decodeModbus("01 03 00 00 00 0A 00 00");
    if (decoded.ok) {
      expect(decoded.crc.ok).toBe(false);
      expect(decoded.issues.some((issue) => issue.includes("CRC"))).toBe(true);
    }
    const short = decodeModbus("01 03");
    expect(short.ok).toBe(false);
    expect(parseHexBytes("0x01, 0x03").bytes).toEqual(new Uint8Array([0x01, 0x03]));
  });
});
