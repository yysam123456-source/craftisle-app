import { describe, expect, it } from "vitest";
import {
  formatDate,
  generateCoordinates,
  generateDates,
  generateIds,
  generatePostalCode,
  generatePostalCodes,
  generateVin,
  generateVins,
  gs1CheckDigit,
  gs1IsValid,
  hyphenateIsbn,
  isbn10CheckDigit,
  isbn10IsValid,
  toDms,
  vinCheckDigit,
  vinIsValid,
} from "../random-ids";
import { seededRandom } from "../csv-table";

describe("ISBN check digits", () => {
  it("computes the known ISBN-10 check digit", () => {
    // 0-306-40615-2
    expect(isbn10CheckDigit("030640615")).toBe("2");
  });

  it("emits X when the remainder is ten", () => {
    // 0-8044-2957-X
    expect(isbn10CheckDigit("080442957")).toBe("X");
  });

  it("validates and rejects ISBN-10 values", () => {
    expect(isbn10IsValid("0-306-40615-2")).toBe(true);
    expect(isbn10IsValid("080442957X")).toBe(true);
    expect(isbn10IsValid("0306406153")).toBe(false);
    expect(isbn10IsValid("12345")).toBe(false);
  });
});

describe("GS1 check digits", () => {
  it("computes the UPC-A check digit", () => {
    // 0-36000-29145-2
    expect(gs1CheckDigit("03600029145")).toBe("2");
  });

  it("computes the EAN-13 check digit", () => {
    // 978-0-306-40615-7
    expect(gs1CheckDigit("978030640615")).toBe("7");
  });

  it("validates codes of every supported length", () => {
    expect(gs1IsValid("96385074")).toBe(true); // EAN-8
    expect(gs1IsValid("036000291452")).toBe(true); // UPC-A
    expect(gs1IsValid("9780306406157")).toBe(true); // EAN-13
    expect(gs1IsValid("00012345600012")).toBe(true); // GTIN-14
    expect(gs1IsValid("036000291453")).toBe(false);
    expect(gs1IsValid("123")).toBe(false);
  });
});

describe("VIN check digit", () => {
  it("matches the published example", () => {
    // 1M8GDM9AXKP042788 — the canonical check-digit example.
    expect(vinCheckDigit("1M8GDM9A0KP042788")).toBe("X");
    expect(vinIsValid("1M8GDM9AXKP042788")).toBe(true);
  });

  it("rejects a wrong check digit, a short VIN and forbidden letters", () => {
    expect(vinIsValid("1M8GDM9A1KP042788")).toBe(false);
    expect(vinIsValid("1M8GDM9AXKP04278")).toBe(false);
    expect(vinIsValid("1M8GDM9AXKP04278O")).toBe(false);
  });

  it("generates VINs that pass validation", () => {
    for (let seed = 1; seed <= 25; seed += 1) {
      const vin = generateVin(seed);
      expect(vin).toHaveLength(17);
      expect(vinIsValid(vin)).toBe(true);
    }
  });

  it("ties the year code on position ten to the requested range", () => {
    const vin = generateVin(11, [2015, 2015]);
    // 2015 is the 6th year after 2010 → "F".
    expect(vin[9]).toBe("F");
  });

  it("refuses oversized batches", () => {
    expect("error" in generateVins(201, 1, [2010, 2020])).toBe(true);
  });
});

describe("generateIds", () => {
  const cases: [string, number, (value: string) => boolean][] = [
    ["isbn10", 10, isbn10IsValid],
    ["isbn13", 13, gs1IsValid],
    ["upc-a", 12, gs1IsValid],
    ["ean8", 8, gs1IsValid],
    ["ean13", 13, gs1IsValid],
    ["gtin14", 14, gs1IsValid],
  ];

  it.each(cases)("produces valid %s values of the right length", (format, length, check) => {
    const result = generateIds(format as never, 5, 3, false);
    if ("error" in result) throw new Error(result.error);
    expect(result.values).toHaveLength(5);
    for (const value of result.values) {
      expect(value).toHaveLength(length);
      expect(check(value)).toBe(true);
    }
  });

  it("is reproducible for a seed", () => {
    const a = generateIds("isbn13", 3, 77, false);
    const b = generateIds("isbn13", 3, 77, false);
    if ("error" in a || "error" in b) throw new Error("unexpected");
    expect(a.values).toEqual(b.values);
  });

  it("hyphenates when asked", () => {
    const result = generateIds("isbn13", 1, 4, true);
    if ("error" in result) throw new Error(result.error);
    expect(result.values[0]).toMatch(/^97[89]-\d-\d{3}-\d{5}-\d$/);
  });

  it("rejects a count of zero and an oversized request", () => {
    expect("error" in generateIds("isbn13", 0, 1, false)).toBe(true);
    expect("error" in generateIds("isbn13", 501, 1, false)).toBe(true);
  });
});

describe("hyphenateIsbn", () => {
  it("groups a 13-digit code", () => {
    expect(hyphenateIsbn("9780306406157")).toBe("978-0-306-40615-7");
  });

  it("leaves an unknown length alone", () => {
    expect(hyphenateIsbn("12345678901")).toBe("12345678901");
  });
});

describe("postal codes", () => {
  it("matches the pattern for every country", () => {
    const random = seededRandom(1);
    const shapes: Record<string, RegExp> = {
      us: /^\d{5}$/,
      us9: /^\d{5}-\d{4}$/,
      ca: /^[ABCEGHJKLMNPRSTVXY]\d[A-Z] \d[A-Z]\d$/,
      uk: /^[A-Z]{2}\d \d[A-Z]{2}$/,
      de: /^\d{5}$/,
      fr: /^\d{5}$/,
      jp: /^\d{3}-\d{4}$/,
      au: /^\d{4}$/,
      nl: /^\d{4} [A-Z]{2}$/,
    };
    for (const [country, shape] of Object.entries(shapes)) {
      const code = generatePostalCode(country, random);
      expect(code, country).toMatch(shape);
    }
  });

  it("falls back to the first country for an unknown code", () => {
    expect(generatePostalCodes("zz", 2, 5)).toHaveProperty("values");
  });

  it("lists codes with a note describing the country", () => {
    const result = generatePostalCodes("jp", 3, 8);
    if ("error" in result) throw new Error(result.error);
    expect(result.values).toHaveLength(3);
    expect(result.note).toContain("Japan");
  });
});

describe("coordinates", () => {
  it("converts decimal degrees to DMS with the right hemisphere", () => {
    expect(toDms(51.5074, "lat")).toBe('51°30\'26.64"N');
    expect(toDms(-0.1278, "lon")).toBe('0°07\'40.08"W');
  });

  it("respects the requested precision and bounds", () => {
    const result = generateCoordinates(20, 6, { min: 10, max: 11 }, { min: 100, max: 101 }, 3, false);
    if ("error" in result) throw new Error(result.error);
    for (const pair of result.values) {
      const [lat, lon] = pair.split(", ").map(Number);
      expect(lat).toBeGreaterThanOrEqual(10);
      expect(lat).toBeLessThanOrEqual(11);
      expect(lon).toBeGreaterThanOrEqual(100);
      expect(lon).toBeLessThanOrEqual(101);
      expect(pair.split(", ")[0]).toMatch(/^\d+\.\d{3}$/);
    }
  });

  it("emits DMS text when asked", () => {
    const result = generateCoordinates(1, 2, { min: -1, max: 1 }, { min: -1, max: 1 }, 2, true);
    if ("error" in result) throw new Error(result.error);
    expect(result.values[0]).toMatch(/°.*[NS], .*°.*[EW]$/);
  });

  it("rejects out-of-range bounds and inverted ranges", () => {
    expect("error" in generateCoordinates(1, 1, { min: -95, max: 0 }, { min: 0, max: 1 }, 2, false)).toBe(true);
    expect("error" in generateCoordinates(1, 1, { min: 5, max: 1 }, { min: 0, max: 1 }, 2, false)).toBe(true);
    expect("error" in generateCoordinates(1, 1, { min: 0, max: 1 }, { min: -200, max: 0 }, 2, false)).toBe(true);
  });
});

describe("dates", () => {
  it("formats a date in each style", () => {
    const date = new Date(Date.UTC(2026, 11, 22, 9, 5));
    expect(formatDate(date, "iso")).toBe("2026-12-22");
    expect(formatDate(date, "iso-datetime")).toBe("2026-12-22T09:05");
    expect(formatDate(date, "us")).toBe("12/22/2026");
    expect(formatDate(date, "eu")).toBe("22/12/2026");
  });

  it("keeps generated dates inside the range", () => {
    const result = generateDates(30, 12, "2026-01-01", "2026-01-31", "iso", false);
    if ("error" in result) throw new Error(result.error);
    for (const value of result.values) {
      expect(value >= "2026-01-01").toBe(true);
      expect(value <= "2026-01-31").toBe(true);
    }
  });

  it("includes a time component when asked", () => {
    const result = generateDates(3, 5, "2026-06-01", "2026-06-02", "iso", true);
    if ("error" in result) throw new Error(result.error);
    expect(result.values.every((value) => value.includes("T"))).toBe(true);
  });

  it("rejects bad and inverted ranges", () => {
    expect("error" in generateDates(1, 1, "nope", "2026-01-01", "iso", false)).toBe(true);
    expect("error" in generateDates(1, 1, "2026-02-01", "2026-01-01", "iso", false)).toBe(true);
  });
});
