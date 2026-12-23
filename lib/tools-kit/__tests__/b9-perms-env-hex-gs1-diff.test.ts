import { describe, expect, it } from "vitest";
import {
  applySymbolicChange,
  applyUmask,
  chmodCommand,
  explainMode,
  modeToSymbolic,
  parseModeInput,
} from "../perms";
import { looksSecret, parseEnv, toDockerList, toJson, toRecord, toShell, toYaml } from "../envfile";
import { hexDump, parseIntelHex, parseHexRecord, toBinary } from "../intelhex";
import { gs1CheckDigit, gs1Date, isValidGtin, parseGs1, withCheckDigit } from "../gs1";
import { asciiOf, diffBytes } from "../bytes-diff";

const mode = (input: string): number => {
  const parsed = parseModeInput(input);
  if ("error" in parsed) throw new Error(parsed.error);
  return parsed.mode;
};

describe("perms", () => {
  it("renders the classic symbolic triplets", () => {
    expect(modeToSymbolic(0o755)).toBe("rwxr-xr-x");
    expect(modeToSymbolic(0o644)).toBe("rw-r--r--");
    expect(modeToSymbolic(0o600)).toBe("rw-------");
  });

  it("marks setuid, setgid and sticky in the x slots", () => {
    expect(modeToSymbolic(0o4755)).toBe("rwsr-xr-x");
    expect(modeToSymbolic(0o2755)).toBe("rwxr-sr-x");
    expect(modeToSymbolic(0o1777)).toBe("rwxrwxrwt");
    expect(modeToSymbolic(0o4644)).toBe("rwSr--r--");
  });

  it("parses octal, prefixed octal and ls-style strings", () => {
    expect(mode("755")).toBe(0o755);
    expect(mode("0755")).toBe(0o755);
    expect(mode("0o600")).toBe(0o600);
    expect(mode("rwxr-xr-x")).toBe(0o755);
    expect(mode("-rwxr-xr-x")).toBe(0o755);
    expect(mode("drwxr-xr-x")).toBe(0o755);
    expect(mode("rwsr-xr-x")).toBe(0o4755);
    expect(mode("rwxrwxrwt")).toBe(0o1777);
  });

  it("rejects junk with a readable sentence", () => {
    expect("error" in parseModeInput("")).toBe(true);
    expect("error" in parseModeInput("999")).toBe(true);
    expect("error" in parseModeInput("rwx")).toBe(true);
  });

  it("applies symbolic changes against a base mode", () => {
    const add = applySymbolicChange(0o644, "u+x");
    expect("mode" in add && add.mode).toBe(0o744);
    const strip = applySymbolicChange(0o666, "go-w");
    expect("mode" in strip && strip.mode).toBe(0o644);
    const assign = applySymbolicChange(0o777, "o=r");
    expect("mode" in assign && assign.mode).toBe(0o774);
    const chain = applySymbolicChange(0o600, "u+x,g+r");
    expect("mode" in chain && chain.mode).toBe(0o740);
    const all = applySymbolicChange(0o000, "a+r");
    expect("mode" in all && all.mode).toBe(0o444);
    expect("error" in applySymbolicChange(0o644, "q+x")).toBe(true);
  });

  it("applies umask and prints a chmod line", () => {
    expect(applyUmask(0o666, 0o022)).toBe(0o644);
    expect(applyUmask(0o777, 0o027)).toBe(0o750);
    expect(chmodCommand(0o755, "run.sh")).toBe("chmod 755 run.sh");
  });

  it("explains risky modes", () => {
    const world = explainMode(0o777);
    expect(world.octal).toBe("777");
    expect(world.notes.some((note) => note.includes("777"))).toBe(true);
    const sticky = explainMode(0o1777);
    expect(sticky.special.sticky).toBe(true);
    expect(sticky.octal).toBe("1777");
    const typed = explainMode(0o444);
    expect(typed.bits[0].execute).toBe(false);
  });
});

describe("envfile", () => {
  const source = [
    "# app config",
    "NODE_ENV=production",
    'DATABASE_URL="postgres://u:p@db:5432/app"  # primary',
    "export API_KEY='abc123'",
    "EMPTY=",
    "MULTI=\"line1\\nline2\"",
    "BAD LINE HERE",
  ].join("\n");

  it("keeps quotes, comments and line numbers", () => {
    const doc = parseEnv(source);
    expect(doc.entries).toHaveLength(5);
    expect(doc.entries[1].comment).toBe("primary");
    expect(doc.entries[1].value).toBe("postgres://u:p@db:5432/app");
    expect(doc.entries[2].exported).toBe(true);
    expect(doc.entries[2].quote).toBe("single");
    expect(doc.entries[4].value).toBe("line1\nline2");
    expect(doc.issues.some((issue) => issue.includes("第 7 行"))).toBe(true);
  });

  it("warns on duplicates and unquoted spaces", () => {
    const doc = parseEnv("A=1\nA=2\nB=hello world");
    expect(doc.entries).toHaveLength(3);
    expect(doc.issues.some((issue) => issue.includes("重复"))).toBe(true);
    expect(doc.issues.some((issue) => issue.includes("空格"))).toBe(true);
    expect(toRecord(doc.entries).A).toBe("2");
  });

  it("emits JSON, shell, YAML and compose lists", () => {
    const entries = parseEnv("A=1\nB=two words\nC=true").entries;
    expect(toJson(entries)).toBe('{\n  "A": "1",\n  "B": "two words",\n  "C": "true"\n}\n');
    expect(toShell(entries)).toBe("export A=1\nexport B='two words'\nexport C=true\n");
    expect(toYaml(entries)).toBe('A: "1"\nB: two words\nC: "true"\n');
    expect(toDockerList(entries)).toBe("      - A=1\n      - B=two words\n      - C=true\n");
  });

  it("spots secret-looking keys", () => {
    expect(looksSecret("STRIPE_SECRET_KEY")).toBe(true);
    expect(looksSecret("DB_PASSWORD")).toBe(true);
    expect(looksSecret("PORT")).toBe(false);
  });
});

/** Build a checksum-correct Intel HEX record. */
function record(kind: number, address: number, data: number[]): string {
  const body = [data.length, (address >> 8) & 0xff, address & 0xff, kind, ...data];
  const sum = body.reduce((total, byte) => total + byte, 0);
  const checksum = (0x100 - (sum & 0xff)) & 0xff;
  return `:${[...body, checksum].map((byte) => byte.toString(16).toUpperCase().padStart(2, "0")).join("")}`;
}

describe("intelhex", () => {
  const file = [
    record(4, 0, [0x00, 0x08]),
    record(0, 0x0000, [0xde, 0xad, 0xbe, 0xef]),
    record(0, 0x0004, [0x01, 0x02]),
    record(5, 0, [0x00, 0x08, 0x00, 0x00]),
    record(1, 0, []),
    "",
  ].join("\n");

  it("validates a record and its checksum", () => {
    const parsed = parseHexRecord(record(0, 0x0100, [0x21, 0x46]));
    expect("error" in parsed).toBe(false);
    if (!("error" in parsed)) {
      expect(parsed.kind).toBe(0);
      expect(parsed.address).toBe(0x0100);
      expect([...parsed.data]).toEqual([0x21, 0x46]);
    }
    const broken = record(0, 0x0100, [0x21, 0x46]);
    const corrupted = `${broken.slice(0, -2)}00`;
    expect("error" in parseHexRecord(corrupted)).toBe(true);
    expect("error" in parseHexRecord("10")).toBe(true);
  });

  it("merges contiguous data and tracks the extended linear base", () => {
    const parsed = parseIntelHex(file);
    expect(parsed.issues).toEqual([]);
    expect(parsed.records).toBe(5);
    expect(parsed.entryPoint).toBe(0x00080000);
    expect(parsed.regions).toHaveLength(1);
    expect(parsed.regions[0].start).toBe(0x00080000);
    expect([...parsed.regions[0].bytes]).toEqual([0xde, 0xad, 0xbe, 0xef, 0x01, 0x02]);
  });

  it("flattens to a binary image with holes filled", () => {
    const parsed = parseIntelHex([record(0, 0x10, [0xaa]), record(0, 0x14, [0xbb]), record(1, 0, [])].join("\n"));
    const { bytes, base } = toBinary(parsed.regions);
    expect(base).toBe(0x10);
    expect([...bytes]).toEqual([0xaa, 0xff, 0xff, 0xff, 0xbb]);
  });

  it("warns when the end record is missing and dumps hex", () => {
    const parsed = parseIntelHex(record(0, 0, [0x41, 0x42]));
    expect(parsed.warnings.some((warning) => warning.includes("结束记录"))).toBe(true);
    const dump = hexDump(new Uint8Array([0x41, 0x42]), 0x1000);
    expect(dump).toContain("00001000");
    expect(dump).toContain("|AB|");
  });
});

describe("gs1", () => {
  it("computes the mod-10 check digit", () => {
    expect(gs1CheckDigit("0950110153000")).toBe(3);
    expect(withCheckDigit("0950110153000")).toBe("09501101530003");
    expect(isValidGtin("09501101530003")).toBe(true);
    expect(isValidGtin("09501101530004")).toBe(false);
    expect(isValidGtin("123")).toBe(false);
  });

  it("parses the parenthesised form", () => {
    const parsed = parseGs1("(01)09501101530003(10)AB123(17)251231");
    expect(parsed.elements.map((element) => element.ai)).toEqual(["01", "10", "17"]);
    expect(parsed.gtin).toBe("09501101530003");
    expect(parsed.issues).toEqual([]);
    expect(gs1Date("251231")).toBe("2025-12-31");
  });

  it("parses the raw form with GS separators", () => {
    const parsed = parseGs1("010950110153000310AB123\u001d17251231");
    expect(parsed.elements.map((element) => element.ai)).toEqual(["01", "10", "17"]);
    expect(parsed.elements[1].value).toBe("AB123");
  });

  it("flags a bad check digit, bad dates and unknown AIs", () => {
    const bad = parseGs1("(01)09501101530004(17)251331(99)ZZZ");
    expect(bad.issues.some((issue) => issue.includes("校验位"))).toBe(true);
    expect(bad.issues.some((issue) => issue.includes("月份"))).toBe(true);
    expect(bad.issues.some((issue) => issue.includes("(99)"))).toBe(true);
  });
});

describe("bytes diff", () => {
  it("reports identical buffers", () => {
    const result = diffBytes(new Uint8Array([1, 2, 3]), new Uint8Array([1, 2, 3]));
    expect(result.identical).toBe(true);
    expect(result.ranges).toEqual([]);
    expect(result.note).toContain("相同");
  });

  it("groups nearby differing bytes into one range", () => {
    const left = new Uint8Array([0, 0, 1, 2, 3, 0, 0, 0]);
    const right = new Uint8Array([0, 0, 9, 8, 7, 0, 0, 0]);
    const result = diffBytes(left, right, 4);
    expect(result.differingBytes).toBe(3);
    expect(result.firstDiff).toBe(2);
    expect(result.ranges).toHaveLength(1);
    expect(result.ranges[0]).toMatchObject({ start: 2, length: 3, left: "01 02 03", right: "09 08 07" });
  });

  it("keeps distant differences apart and reports a size gap", () => {
    const left = new Uint8Array([1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2]);
    const right = new Uint8Array([9, 0, 0, 0, 0, 0, 0, 0, 0, 0, 9, 9]);
    const result = diffBytes(left, right, 2);
    expect(result.ranges).toHaveLength(3);
    expect(result.ranges[2].start).toBe(11);
    expect(result.leftSize).toBe(11);
    expect(result.rightSize).toBe(12);
    expect(asciiOf("41 42 43")).toBe("ABC");
  });
});
