import { describe, expect, it } from "vitest";
import { sortIssues, validateShopifyCsv } from "../shopify-csv";
import { AVERY_5160, parseAddresses, planClassroom, renderClassroomSvg, renderLabelPage, paginateLabels } from "../print-grids";
import { buildOfx, normalizeDate, parseOfx, parseOfxDate, parseTransactionCsv, transactionsToCsv } from "../ofx";

describe("shopify csv", () => {
  const header = "Handle,Title,Vendor,Type,Published,Variant SKU,Variant Price,Image Src";
  const good = [
    header,
    "cotton-tee,Cotton Tee,Acme,Shirt,TRUE,SKU-1,19.99,https://cdn.example.com/a.jpg",
    "cotton-tee,,Acme,Shirt,,,,,",
    "mug,Coffee Mug,Acme,Home,FALSE,SKU-2,12.00,https://cdn.example.com/b.jpg",
  ].join("\n");

  it("passes a well-formed file", () => {
    const report = validateShopifyCsv(good);
    expect(report.products).toBe(2);
    expect(report.variants).toBe(2);
    expect(report.issues).toHaveLength(0);
  });

  it("requires the mandatory columns", () => {
    const report = validateShopifyCsv("Handle,Title\nx,y");
    const fields = report.issues.map((i) => i.field);
    expect(fields).toContain("Vendor");
    expect(fields).toContain("Type");
    expect(fields).toContain("Published");
  });

  it("catches duplicate handles, duplicate SKUs and bad numbers", () => {
    const text = [
      header,
      "tee,A,Acme,Shirt,TRUE,SKU-1,19.99,https://x.test/a.jpg",
      "tee,B,Acme,Shirt,TRUE,SKU-1,abc,not-a-url",
    ].join("\n");
    const report = validateShopifyCsv(text);
    const messages = report.issues.map((i) => i.message).join(" | ");
    expect(messages).toContain("重复");
    expect(messages).toContain("不是数字");
    expect(report.issues.some((i) => i.field === "Image Src" && i.level === "warning")).toBe(true);
  });

  it("flags a variant row with no product above it", () => {
    const report = validateShopifyCsv([header, ",Orphan,Acme,Shirt,TRUE,,,,"].join("\n"));
    expect(report.issues[0].message).toContain("前面没有产品行");
  });

  it("sorts errors before warnings", () => {
    const sorted = sortIssues([
      { row: 5, field: "a", message: "w", level: "warning" },
      { row: 3, field: "b", message: "e", level: "error" },
      { row: 2, field: "c", message: "e2", level: "error" },
    ]);
    expect(sorted.map((i) => i.message)).toEqual(["e2", "e", "w"]);
  });

  it("handles an empty file", () => {
    const report = validateShopifyCsv("");
    expect(report.issues[0].level).toBe("error");
  });
});

describe("mailing labels", () => {
  const text = ["张伟\n福州", "", "李娜\n厦门", "---", "王芳\n泉州"].join("\n");

  it("splits on blank lines and on ---", () => {
    const addresses = parseAddresses(text);
    expect(addresses).toHaveLength(3);
    expect(addresses[0].lines).toEqual(["张伟", "福州"]);
  });

  it("honours the skip offset on the first page only", () => {
    const addresses = parseAddresses(text);
    const pages = paginateLabels(addresses, { ...AVERY_5160, skip: 27 });
    expect(pages[0].slots).toHaveLength(3);
    expect(pages[0].slots[0]).toMatchObject({ col: 0, row: 9 });
  });

  it("starts a second page when the sheet fills", () => {
    const many = Array.from({ length: 31 }, (_, i) => ({ lines: [`Guest ${i}`] }));
    const pages = paginateLabels(many, AVERY_5160);
    expect(pages).toHaveLength(2);
    expect(pages[0].slots).toHaveLength(30);
    expect(pages[1].slots).toHaveLength(1);
  });

  it("draws an outline for every slot and text for every label", () => {
    const pages = paginateLabels(parseAddresses(text), AVERY_5160);
    const svg = renderLabelPage(pages[0], AVERY_5160);
    expect((svg.match(/<rect /g) ?? []).length).toBeGreaterThanOrEqual(30);
    expect(svg).toContain("张伟");
  });
});

describe("classroom seating", () => {
  const students = ["张伟", "李娜", "王芳", "赵磊", "孙悦"];

  it("fills front row first and keeps gaps", () => {
    const plan = planClassroom(students, 2, 3);
    expect(plan.desks[0]).toMatchObject({ row: 0, col: 0, name: "张伟" });
    expect(plan.desks[5].name).toBeNull();
    expect(plan.unplaced).toEqual([]);
  });

  it("lists students who do not fit", () => {
    const plan = planClassroom(students, 1, 2);
    expect(plan.unplaced).toEqual(["王芳", "赵磊", "孙悦"]);
  });

  it("clamps the grid", () => {
    const plan = planClassroom(students, 0, 99);
    expect(plan.rows).toBe(1);
    expect(plan.cols).toBe(20);
  });

  it("renders a desk per seat", () => {
    const svg = renderClassroomSvg(planClassroom(students, 2, 3));
    // 讲台 bar + six desks + the white background rect svgDoc adds.
    expect((svg.match(/<rect /g) ?? []).length).toBe(2 + 6);
    expect(svg).toContain("张伟");
  });
});

describe("ofx", () => {
  const sgml = [
    "OFXHEADER:100",
    "DATA:OFXSGML",
    "VERSION:102",
    "",
    "<OFX>",
    "<BANKMSGSRSV1><STMTTRNRS><STMTRS><CURDEF>USD",
    "<BANKACCTFROM><BANKID>123<ACCTID>456<ACCTTYPE>CHECKING</BANKACCTFROM>",
    "<BANKTRANLIST><DTSTART>20240101<DTEND>20240131",
    "<STMTTRN><TRNTYPE>DEBIT<DTPOSTED>20240115120000[-5:EST]<TRNAMT>-42.50<FITID>A1<NAME>Coffee Shop<MEMO>Latte</STMTTRN>",
    "<STMTTRN><TRNTYPE>CREDIT<DTPOSTED>20240116120000<TRNAMT>1200.00<FITID>A2<NAME>Payroll</STMTTRN>",
    "</BANKTRANLIST><LEDGERBAL><BALAMT>1157.50<DTASOF>20240131</LEDGERBAL>",
    "</STMTRS></STMTTRNRS></BANKMSGSRSV1>",
    "</OFX>",
  ].join("\n");

  it("parses SGML leaves and transactions", () => {
    const result = parseOfx(sgml);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.transactions).toHaveLength(2);
    expect(result.value.transactions[0]).toMatchObject({ date: "2024-01-15", amount: -42.5, name: "Coffee Shop" });
    expect(result.value.currency).toBe("USD");
    expect(result.value.balance).toBe(1157.5);
  });

  it("parses the XML flavour with the same tokenizer", () => {
    const xml = [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<OFX><BANKMSGSRSV1><STMTTRNRS><STMTRS><CURDEF>EUR</CURDEF>',
      "<BANKACCTFROM><BANKID>9</BANKID><ACCTID>777</ACCTID><ACCTTYPE>SAVINGS</ACCTTYPE></BANKACCTFROM>",
      "<BANKTRANLIST><DTSTART>20240201</DTSTART>",
      "<STMTTRN><TRNTYPE>DEBIT</TRNTYPE><DTPOSTED>20240203120000</DTPOSTED><TRNAMT>-9.99</TRNAMT>",
      "<FITID>B1</FITID><NAME>Bookstore</NAME></STMTTRN>",
      "</BANKTRANLIST></STMTRS></STMTTRNRS></BANKMSGSRSV1></OFX>",
    ].join("\n");
    const result = parseOfx(xml);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.transactions).toHaveLength(1);
    expect(result.value.transactions[0]).toMatchObject({ amount: -9.99, name: "Bookstore" });
    expect(result.value.currency).toBe("EUR");
    expect(result.value.accountType).toBe("SAVINGS");
  });

  it("rejects a file without OFX", () => {
    expect(parseOfx("hello").ok).toBe(false);
  });

  it("skips a transaction with no amount and never throws", () => {
    const broken = "<OFX><STMTTRN><TRNTYPE>DEBIT<DTPOSTED>20240115<FITID>X</STMTTRN></OFX>";
    const result = parseOfx(broken);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.transactions).toHaveLength(0);
  });

  it("reads both date forms and rejects impossible months", () => {
    expect(parseOfxDate("20240115120000[-5:EST]")).toBe("2024-01-15");
    expect(parseOfxDate("20240115")).toBe("2024-01-15");
    expect(parseOfxDate("20241315")).toBeNull();
    expect(normalizeDate("15.01.2024")).toBe("2024-01-15");
    expect(normalizeDate("01/15/2024")).toBe("2024-01-15");
    expect(normalizeDate("nope")).toBeNull();
  });

  it("builds a file that parses back", () => {
    const text = buildOfx({
      accountId: "456",
      transactions: [
        { date: "2024-01-15", amount: -42.5, name: "Coffee & Co", memo: "Latte" },
        { date: "2024-01-16", amount: 1200, name: "Payroll" },
      ],
    });
    const result = parseOfx(text);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.transactions.map((t) => t.amount)).toEqual([-42.5, 1200]);
    expect(result.value.transactions[0].name).toBe("Coffee & Co");
    expect(result.value.transactions[1].fitId).toBe("202401160002");
  });

  it("reads bank CSV including parentheses negatives and symbols", () => {
    const csv = ["Date,Amount,Description,Memo", "2024-01-15,(42.50),Coffee,", "2024/01/16,\"$1,200.00\",Payroll,Jan"].join("\n");
    const parsed = parseTransactionCsv(csv);
    expect(parsed.issues).toEqual([]);
    expect(parsed.transactions.map((t) => t.amount)).toEqual([-42.5, 1200]);
    expect(parsed.transactions[1].memo).toBe("Jan");
  });

  it("reports a bad date row instead of dropping it silently", () => {
    const parsed = parseTransactionCsv(["Date,Amount", "yesterday,10"].join("\n"));
    expect(parsed.issues[0]).toContain("第 2 行");
    expect(parsed.transactions).toHaveLength(0);
  });

  it("exports CSV with quoting", () => {
    const csv = transactionsToCsv([{ date: "2024-01-15", amount: -42.5, type: "DEBIT", name: 'Coffee, "Bean"', memo: "" }]);
    expect(csv.split("\n")[1]).toBe('2024-01-15,-42.50,DEBIT,"Coffee, ""Bean""",');
  });
});
