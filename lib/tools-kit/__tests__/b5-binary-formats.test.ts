import { describe, expect, it } from "vitest";
import { decodeCbor, decodeMsgpack, encodeCbor, encodeMsgpack, toBytes, toHex } from "../cbor";
import { decodeBPlist, encodeBPlist } from "../bplist";

describe("hex helpers", () => {
  it("round trips and rejects junk", () => {
    expect(toHex(toBytes("0A b1"))).toBe("0ab1");
    expect(() => toBytes("abc")).toThrow(/odd/);
    expect(() => toBytes("zz")).toThrow(/non-hex/);
  });
});

describe("CBOR", () => {
  const sample = {
    name: "张伟",
    age: 41,
    score: 3.5,
    tags: ["a", "b"],
    active: true,
    note: null,
    raw: { $bytes: "00ff10" },
  };

  it("matches hand-written vectors", () => {
    expect(encodeCbor(0)).toBe("00");
    expect(encodeCbor(-1)).toBe("20");
    expect(encodeCbor(23)).toBe("17");
    expect(encodeCbor(24)).toBe("1818");
    expect(encodeCbor(true)).toBe("f5");
    expect(encodeCbor(null)).toBe("f6");
    expect(encodeCbor("a")).toBe("6161");
    expect(encodeCbor([1, 2])).toBe("820102");
    expect(encodeCbor({ a: 1 })).toBe("a1616101");
  });

  it("decodes the same vectors", () => {
    expect(decodeCbor("1818")).toBe(24);
    expect(decodeCbor("20")).toBe(-1);
    expect(decodeCbor("a1616101")).toEqual({ a: 1 });
    expect(decodeCbor("820102")).toEqual([1, 2]);
  });

  it("round trips a mixed document", () => {
    expect(decodeCbor(encodeCbor(sample as never))).toEqual(sample);
  });

  it("decodes half floats and float32", () => {
    expect(decodeCbor("f93c00")).toBe(1);
    expect(decodeCbor("f90000")).toBe(0);
    expect(decodeCbor("fa3fc00000")).toBeCloseTo(1.5, 5);
  });

  it("names a tag instead of dropping it", () => {
    const tagged = decodeCbor("c11a514b67b0") as Record<string, unknown>;
    expect(Object.keys(tagged)[0]).toBe("$tag1");
  });

  it("refuses trailing bytes and reserved info", () => {
    expect(() => decodeCbor("0000")).toThrow(/trailing/);
    expect(() => decodeCbor("1c")).toThrow(/reserved/);
  });
});

describe("MessagePack", () => {
  const sample = { a: 1, b: [true, false], c: "hi", d: 2.5, e: null };

  it("matches the spec's own examples", () => {
    expect(encodeMsgpack(1)).toBe("01");
    expect(encodeMsgpack(-1)).toBe("ff");
    expect(encodeMsgpack(127)).toBe("7f");
    expect(encodeMsgpack(128)).toBe("cc80");
    expect(encodeMsgpack(-33)).toBe("d0df");
    expect(encodeMsgpack("hi")).toBe("a26869");
    expect(encodeMsgpack(true)).toBe("c3");
    expect(encodeMsgpack(null)).toBe("c0");
    expect(encodeMsgpack([1, 2, 3])).toBe("93010203");
    expect(encodeMsgpack({ a: 1 })).toBe("81a16101");
  });

  it("decodes those same bytes", () => {
    expect(decodeMsgpack("cc80")).toBe(128);
    expect(decodeMsgpack("d0df")).toBe(-33);
    expect(decodeMsgpack("92c3c2")).toEqual([true, false]);
  });

  it("round trips integers at every width", () => {
    for (const value of [0, 1, 127, 128, 65535, 65536, 4294967295, 4294967296, -32, -33, -128, -129, -32768, -32769, -2147483648]) {
      expect(decodeMsgpack(encodeMsgpack(value))).toBe(value);
    }
  });

  it("round trips a mixed document", () => {
    expect(decodeMsgpack(encodeMsgpack(sample as never))).toEqual(sample);
  });

  it("keeps byte strings as bytes", () => {
    expect(decodeMsgpack(encodeMsgpack({ $bytes: "deadbeef" }))).toEqual({ $bytes: "deadbeef" });
  });

  it("rejects an unknown type byte", () => {
    expect(() => decodeMsgpack("c1")).toThrow(/unsupported/);
  });
});

describe("binary plist", () => {
  const sample = {
    name: "张伟",
    labels: ["a", "b", "c"],
    nested: { n: 42, ok: true, ratio: 0.25 },
    empty: [],
  };

  it("writes the header and reads its own output", () => {
    const hex = encodeBPlist(sample as never);
    expect(hex.startsWith(toHex(new TextEncoder().encode("bplist00")))).toBe(true);
    const { value, objects } = decodeBPlist(hex);
    expect(value).toEqual(sample);
    expect(objects).toBeGreaterThan(4);
  });

  it("round trips scalars and negative ints", () => {
    for (const value of [0, 1, 255, 256, 65535, -1, -1000, true, false, null, "", "ascii", "中文"]) {
      expect(decodeBPlist(encodeBPlist(value as never)).value).toEqual(value);
    }
  });

  it("decodes a hand-built plist byte for byte", () => {
    // {"a": 1} written by hand: header, dict(0xd1 key#1 value#2), "a", int 1,
    // offset table [8, 11, 13], then the 32-byte trailer.
    const hex =
      "62706c6973743030" +
      "d10102" +
      "5161" +
      "1001" +
      "080b0d" +
      "000000000000" + "0101" +
      "0000000000000003" + "0000000000000000" + "000000000000000f";
    expect(decodeBPlist(hex)).toEqual({ value: { a: 1 }, objects: 3 });
  });

  it("rejects a truncated file", () => {
    const hex = encodeBPlist({ a: 1 } as never);
    expect(() => decodeBPlist(hex.slice(0, 20))).toThrow();
  });

  it("shares keys between identical strings", () => {
    const hex = encodeBPlist({ a: 1, b: 2 } as never);
    const { objects } = decodeBPlist(hex);
    expect(objects).toBe(5); // top dict + 2 keys + 2 values
  });
});
