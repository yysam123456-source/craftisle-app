import { describe, expect, it } from "vitest";

import { analyseHeaders, splitHeaderFields } from "../mail-headers";
import { formatDmarcSummary, parseDmarcReport } from "../dmarc-reports";
import { parseBencode, summariseTorrent } from "../bencode";
import { parseZone } from "../dns-zone";

describe("header field splitting", () => {
  it("unfolds continuation lines and keeps colons inside values", () => {
    const fields = splitHeaderFields("Subject: hello\n\tworld\nReceived: from a by b;\n Mon, 1 Jan 2026\nX-Time: 12:30:00");
    expect(fields).toHaveLength(3);
    expect(fields[0].value).toBe("hello world");
    expect(fields[1].value).toBe("from a by b; Mon, 1 Jan 2026");
    expect(fields[2].value).toBe("12:30:00");
  });
});

describe("header analysis", () => {
  const base = [
    "Return-Path: <bounce@sender.example.net>",
    "Received: from mailer.example.net (mailer.example.net [203.0.113.24])",
    "\tby mx.example.com with ESMTPS id 4Xy2; Mon, 22 Dec 2026 09:12:04 +0800",
    "Received: from queue.example.net (queue.example.net [198.51.100.7])",
    "\tby mailer.example.net with ESMTP id 9Kd1; Mon, 22 Dec 2026 09:12:01 +0800",
    "Authentication-Results: mx.example.com; spf=pass smtp.mailfrom=mailer.example.net; dkim=fail header.d=mailer.example.net",
    "DKIM-Signature: v=1; d=mailer.example.net; s=sel1",
    "From: Billing <billing@mailer.example.net>",
    "Reply-To: accounts@other-domain.example",
    "Subject: Invoice",
    "Date: Mon, 22 Dec 2026 09:11:58 +0800",
    "Message-ID: <9Kd1@mailer.example.net>",
  ].join("\n");

  it("reads the transport chain newest first with addresses", () => {
    const report = analyseHeaders(base);
    expect(report.ok).toBe(true);
    if (!report.ok) return;
    expect(report.value.received).toHaveLength(2);
    expect(report.value.received[0].from).toBe("mailer.example.net");
    expect(report.value.received[0].ip).toBe("203.0.113.24");
    expect(report.value.received[1].by).toBe("mailer.example.net");
  });

  it("records the authentication verdicts and signing domain", () => {
    const report = analyseHeaders(base);
    if (!report.ok) return;
    expect(report.value.auth.spf).toBe("pass");
    expect(report.value.auth.dkim).toBe("fail");
    expect(report.value.dkimDomains).toEqual(["mailer.example.net"]);
    expect(report.value.warnings.some((warning) => warning.includes("dkim=fail"))).toBe(true);
  });

  it("warns on a Reply-To that leaves the From domain but only notes the envelope sender", () => {
    const report = analyseHeaders(base);
    if (!report.ok) return;
    expect(report.value.fromDomain).toBe("mailer.example.net");
    expect(report.value.warnings.some((warning) => warning.includes("business-email-compromise"))).toBe(true);
    expect(report.value.warnings.some((warning) => warning.includes("envelope"))).toBe(false);
    expect(report.value.notes.some((note) => note.includes("envelope sender"))).toBe(true);
  });

  it("flags duplicate and missing required fields", () => {
    const report = analyseHeaders("From: a@x.example\nFrom: b@x.example\nSubject: hi");
    if (!report.ok) return;
    expect(report.value.warnings.some((warning) => warning.includes("2 From fields"))).toBe(true);
    expect(report.value.warnings.some((warning) => warning.includes("no Date"))).toBe(true);
    expect(report.value.warnings.some((warning) => warning.includes("no Message-ID"))).toBe(true);
  });

  it("refuses an empty paste", () => {
    expect(analyseHeaders("   \n  ").ok).toBe(false);
  });
});

describe("DMARC aggregate reports", () => {
  const xml = `<?xml version="1.0"?>
<feedback>
  <report_metadata>
    <org_name>Example Receiver</org_name>
    <email>dmarc@receiver.example</email>
    <report_id>r-1</report_id>
    <date_range><begin>1766275200</begin><end>1766361600</end></date_range>
  </report_metadata>
  <policy_published><domain>example.com</domain><p>quarantine</p></policy_published>
  <record>
    <row><source_ip>203.0.113.24</source_ip><count>42</count>
      <policy_evaluated><disposition>none</disposition><dkim>pass</dkim><spf>pass</spf></policy_evaluated></row>
    <identifiers><header_from>example.com</header_from></identifiers>
    <auth_results><dkim><result>pass</result></dkim><spf><result>pass</result></spf></auth_results>
  </record>
  <record>
    <row><source_ip>198.51.100.7</source_ip><count>6</count>
      <policy_evaluated><disposition>quarantine</disposition><dkim>fail</dkim><spf>fail</spf></policy_evaluated></row>
    <identifiers><header_from>example.com</header_from><envelope_from>bounce.other.example</envelope_from></identifiers>
    <auth_results><spf><result>softfail</result></spf></auth_results>
  </record>
</feedback>`;

  it("totals messages and splits them by disposition", () => {
    const report = parseDmarcReport(xml);
    expect(report.ok).toBe(true);
    if (!report.ok) return;
    expect(report.value.totalMessages).toBe(48);
    expect(report.value.byDisposition).toEqual({ none: 42, quarantine: 6, reject: 0 });
    expect(report.value.domain).toBe("example.com");
    expect(report.value.policy).toBe("quarantine");
    expect(report.value.dateBegin).toBe("2025-12-21T00:00:00Z");
  });

  it("ranks sources and counts aligned failures separately from raw ones", () => {
    const report = parseDmarcReport(xml);
    if (!report.ok) return;
    expect(report.value.bySourceIp[0]).toEqual({ ip: "203.0.113.24", messages: 42, failed: 0 });
    expect(report.value.bySourceIp[1]).toEqual({ ip: "198.51.100.7", messages: 6, failed: 6 });
    expect(report.value.authSpfFail).toBe(6);
    expect(report.value.alignedSpfFail).toBe(6);
    expect(report.value.warnings.some((warning) => warning.includes("198.51.100.7"))).toBe(true);
  });

  it("accepts namespace prefixes and renders a summary", () => {
    const prefixed = xml.replace(/<(\/?)(record|row|policy_evaluated|auth_results|identifiers|report_metadata|policy_published)(\b)/g, "<$1ns:$2$3");
    const report = parseDmarcReport(prefixed);
    expect(report.ok).toBe(true);
    if (!report.ok) return;
    expect(report.value.totalMessages).toBe(48);
    const text = formatDmarcSummary(report.value);
    expect(text).toContain("Messages          48");
    expect(text).toContain("quarantined       6");
  });

  it("rejects something that is not a report", () => {
    expect(parseDmarcReport("<html><body>hello</body></html>").ok).toBe(false);
    expect(parseDmarcReport("<feedback></feedback>").ok).toBe(false);
    expect(parseDmarcReport("").ok).toBe(false);
  });
});

describe("bencode", () => {
  const pieces = "A".repeat(80);
  const torrent = `d8:announce17:http://tracker.ex4:infod6:lengthi1000e4:name5:a.txt12:piece lengthi256e6:pieces80:${pieces}ee`;
  const bytes = new TextEncoder().encode(torrent);

  it("decodes integers, strings, lists and dictionaries", () => {
    const parsed = parseBencode(new TextEncoder().encode("d3:bar4:spam3:fooi42e4:listl1:a1:bee"));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    if (parsed.value.kind !== "dict") throw new Error("expected dict");
    const foo = parsed.value.entries.foo;
    expect(foo.kind).toBe("int");
    const list = parsed.value.entries.list;
    expect(list.kind === "list" && list.items).toHaveLength(2);
  });

  it("summarises a torrent and keeps a consistent piece table quiet", () => {
    const parsed = parseBencode(bytes);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const summary = summariseTorrent(parsed.value);
    expect(summary.ok).toBe(true);
    if (!summary.ok) return;
    expect(summary.value.name).toBe("a.txt");
    expect(summary.value.totalBytes).toBe(1000);
    expect(summary.value.pieceCount).toBe(4);
    expect(summary.value.trackers).toEqual(["http://tracker.ex"]);
    expect(summary.value.warnings).toHaveLength(0);
  });

  it("flags an inconsistent piece table", () => {
    const broken = parseBencode(new TextEncoder().encode(`d4:infod6:lengthi1000e4:name1:a12:piece lengthi256e6:pieces20:${"B".repeat(20)}ee`));
    if (!broken.ok) throw new Error("should parse");
    const summary = summariseTorrent(broken.value);
    if (!summary.ok) return;
    expect(summary.value.warnings.some((warning) => warning.includes("piece table"))).toBe(true);
  });

  it("refuses trailing bytes, empty input and non-torrent dictionaries", () => {
    expect(parseBencode(new TextEncoder().encode("i42e junk")).ok).toBe(false);
    expect(parseBencode(new Uint8Array()).ok).toBe(false);
    const notTorrent = parseBencode(new TextEncoder().encode("d3:fooi1ee"));
    if (!notTorrent.ok) throw new Error("should parse");
    expect(summariseTorrent(notTorrent.value).ok).toBe(false);
  });
});

describe("zone files", () => {
  const zone = `$TTL 3600
$ORIGIN example.com.
@       IN  SOA ns1.example.com. hostmaster.example.com. (
            2026122201 ; serial
            7200 3600 1209600 300 )
@           IN  NS      ns1.example.com.
@           IN  A       203.0.113.10
www         IN  A       203.0.113.11
blog        IN  CNAME   www
old         IN  CNAME   www
            IN  A       203.0.113.13
bad         IN  A       999.0.113.5
mail        IN  MX  10  mail.example.com.`;

  it("collects records, inherits owner names and counts types", () => {
    const report = parseZone(zone);
    expect(report.ok).toBe(true);
    if (!report.ok) return;
    expect(report.value.origin).toBe("example.com.");
    expect(report.value.records.some((record) => record.name === "bad" && record.type === "A")).toBe(true);
    expect(report.value.byType.find((entry) => entry.type === "A")?.count).toBe(4);
    expect(report.value.records.filter((record) => record.type === "A")[0].ttl).toBe(3600);
  });

  it("catches a CNAME sharing its name and a malformed address", () => {
    const report = parseZone(zone);
    if (!report.ok) return;
    expect(report.value.warnings.some((warning) => warning.includes("CNAME beside A"))).toBe(true);
    expect(report.value.warnings.some((warning) => warning.includes("999.0.113.5"))).toBe(true);
  });

  it("warns when SOA or NS are missing", () => {
    const report = parseZone("$TTL 300\nwww IN A 203.0.113.9");
    if (!report.ok) return;
    expect(report.value.warnings.some((warning) => warning.includes("No SOA"))).toBe(true);
    expect(report.value.warnings.some((warning) => warning.includes("No NS"))).toBe(true);
  });

  it("notes a missing TTL and refuses text with no records", () => {
    const report = parseZone("www IN A 203.0.113.9");
    if (!report.ok) return;
    expect(report.value.warnings.some((warning) => warning.includes("no TTL"))).toBe(true);
    expect(parseZone("; only a comment").ok).toBe(false);
  });
});
