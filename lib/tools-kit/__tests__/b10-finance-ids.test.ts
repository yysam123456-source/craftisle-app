import { describe, expect, it } from "vitest";
import {
  checkBic,
  checkCard,
  checkIban,
  checkVat,
  deVatValid,
  IBAN_LENGTHS,
  ibanMod97,
  ISO_COUNTRIES,
  luhnValid,
  nlVatValid,
} from "../finance-ids";

describe("IBAN", () => {
  it("accepts the registry examples and rejects a swapped digit", () => {
    for (const iban of [
      "GB82WEST12345698765432",
      "DE89370400440532013000",
      "NL91ABNA0417164300",
      "FR1420041010050500013M02606",
    ]) {
      const result = checkIban(iban);
      expect(result.valid, iban).toBe(true);
      expect(result.remainder).toBe(1);
    }
    expect(checkIban("DE89370400440532013001").valid).toBe(false);
  });

  it("reports length problems per country", () => {
    const result = checkIban("DE8937040044053201300"); // 21 characters
    expect(result.valid).toBe(false);
    expect(result.expectedLength).toBe(22);
    expect(result.issues.join(" ")).toContain("22");
  });

  it("formats in groups of four and strips spaces", () => {
    expect(checkIban("gb82 west 1234 5698 7654 32").formatted).toBe("GB82 WEST 1234 5698 7654 32");
    expect(ibanMod97("GB82WEST12345698765432")).toBe(1);
    expect(IBAN_LENGTHS.GB).toBe(22);
  });

  it("flags a country with no registry entry", () => {
    const result = checkIban("ZZ12ABCDEFGH");
    expect(result.valid).toBe(false);
    expect(result.issues.join(" ")).toContain("没有 ZZ");
  });
});

describe("BIC", () => {
  it("accepts 8 and 11 character codes", () => {
    const eight = checkBic("DEUTDEFF");
    expect(eight.valid).toBe(true);
    expect(eight.isPrimaryOffice).toBe(true);
    expect(eight.branch).toBeNull();

    const eleven = checkBic("DEUT DE FF 500");
    expect(eleven.valid).toBe(true);
    expect(eleven.branch).toBe("500");
    expect(eleven.bankCode).toBe("DEUT");
  });

  it("rejects a bad shape and an unknown country", () => {
    expect(checkBic("DEUTD").valid).toBe(false);
    expect(checkBic("DEUTZZFF").valid).toBe(false);
    expect(ISO_COUNTRIES).toContain("DE");
  });

  it("warns that location 00 is a test code", () => {
    const result = checkBic("DEUTDE00");
    expect(result.isTestBic).toBe(true);
    expect(result.issues.join(" ")).toContain("测试");
  });
});

describe("Luhn and cards", () => {
  it("checks the algorithm on known numbers", () => {
    expect(luhnValid("4111111111111111")).toBe(true);
    expect(luhnValid("4111111111111112")).toBe(false);
  });

  it("identifies brands and lengths", () => {
    const cases: [string, string][] = [
      ["4111111111111111", "Visa"],
      ["5555555555554444", "Mastercard"],
      ["378282246310005", "American Express"],
      ["6011111111111117", "Discover"],
      ["3530111333300000", "JCB"],
      ["30569309025904", "Diners Club"],
      ["6200000000000005", "UnionPay 银联"],
    ];
    for (const [number, brand] of cases) {
      const result = checkCard(number);
      expect(result.brand).toBe(brand);
      expect(result.issues, number).toEqual([]);
    }
  });

  it("masks all but the last four digits", () => {
    expect(checkCard("4111 1111 1111 1111").masked.endsWith("1111")).toBe(true);
    expect(checkCard("4111 1111 1111 1111").masked).not.toContain("4111 1111");
  });

  it("rejects a wrong digit and an unknown brand", () => {
    expect(checkCard("4111111111111112").valid).toBe(false);
    const odd = checkCard("9999999999999995");
    expect(odd.brand).toBe("未识别");
    expect(odd.valid).toBe(false);
  });

  it("accepts UnionPay without a Luhn guarantee", () => {
    const result = checkCard("6200000000000001"); // fails Luhn by design
    expect(result.luhn).toBe(false);
    expect(result.issues).toEqual([]);
  });
});

describe("EU VAT", () => {
  it("validates the German check digit", () => {
    // MOD 11,10 leaves exactly one correct check digit for any base, so the
    // valid number is derived rather than copied from a list of guesses.
    const base = "13669597";
    const passing = Array.from({ length: 10 }, (_, digit) => `${base}${digit}`).filter(deVatValid);
    expect(passing).toHaveLength(1);

    const result = checkVat(`DE${passing[0]}`);
    expect(result.valid).toBe(true);
    expect(result.checksumRun).toBe(true);
    const wrong = `${base}${(Number(passing[0].slice(-1)) + 1) % 10}`;
    expect(checkVat(`DE${wrong}`).valid).toBe(false);
  });

  it("validates the Dutch BSN part", () => {
    expect(nlVatValid("004495445")).toBe(true);
    expect(nlVatValid("004495446")).toBe(false);
    expect(checkVat("NL004495445B01").valid).toBe(true);
  });

  it("checks Italian Luhn and Belgian modulo 97", () => {
    expect(checkVat("IT12345678903").checksumRun).toBe(true);
    expect(checkVat("IT12345678904").valid).toBe(false);
    expect(checkVat("BE0417497106").valid).toBe(true);
    expect(checkVat("BE0417497107").valid).toBe(false);
  });

  it("says format-only when no public check digit exists", () => {
    const result = checkVat("FR12345678901");
    expect(result.valid).toBe(true);
    expect(result.checksumRun).toBe(false);
    expect(result.checksumOk).toBeNull();
  });

  it("rejects a bad format and an unknown country", () => {
    expect(checkVat("DE13669").valid).toBe(false);
    expect(checkVat("XX123456789").valid).toBe(false);
  });
});
