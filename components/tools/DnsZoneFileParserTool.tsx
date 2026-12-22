"use client";

/** BIND zone file reader: record inventory, type counts, structural warnings. */

import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { formatZoneReport, parseZone } from "@/lib/tools-kit/dns-zone";
import { ok } from "@/lib/tools-kit/types";

const SAMPLE = `$TTL 3600
$ORIGIN example.com.
@       IN  SOA ns1.example.com. hostmaster.example.com. (
            2026122201 ; serial
            7200       ; refresh
            3600       ; retry
            1209600    ; expire
            300 )      ; minimum
@           IN  NS      ns1.example.com.
@           IN  NS      ns2.example.com.
@           IN  A       203.0.113.10
www         IN  A       203.0.113.11
api         IN  A       203.0.113.12
blog        IN  CNAME   www
old         IN  CNAME   www
            IN  A       203.0.113.13
@           IN  MX  10  mail.example.com.
@           IN  TXT     "v=spf1 include:_spf.example.net -all"
_dmarc      IN  TXT     "v=DMARC1; p=quarantine; rua=mailto:dmarc@example.com"
mail        IN  A       999.0.113.5`;

export default function DnsZoneFileParserTool() {
  return (
    <DualTextShell
      inputLabel="Zone file"
      outputLabel="Record inventory"
      inputPlaceholder={"$TTL 3600\n@ IN SOA …"}
      initialInput={SAMPLE}
      rows={16}
      runLabel="Parse zone"
      downloadName="zone-records.txt"
      onRun={(input) => {
        const report = parseZone(input);
        if (!report.ok) return report;
        return ok(formatZoneReport(report.value));
      }}
      footer={
        <p className="text-xs text-muted-foreground">
          Parentheses that continue a record, the three ways of writing an inherited owner name, and
          comments outside quotes are all handled. A CNAME sharing a name with another type, a
          missing SOA or a bad A record is reported rather than silently dropped.
        </p>
      }
    />
  );
}
