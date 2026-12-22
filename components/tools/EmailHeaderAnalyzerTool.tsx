"use client";

/** Email header analyser: transport chain, authentication verdicts, address mismatches. */

import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { analyseHeaders, formatHeaderReport } from "@/lib/tools-kit/mail-headers";
import { ok } from "@/lib/tools-kit/types";

const SAMPLE = `Return-Path: <bounce@mailer.example.net>
Received: from mailer.example.net (mailer.example.net [203.0.113.24])
	by mx.example.com with ESMTPS id 4Xy2
	for <you@example.com>; Mon, 22 Dec 2026 09:12:04 +0800
Received: from queue.example.net (queue.example.net [198.51.100.7])
	by mailer.example.net with ESMTP id 9Kd1; Mon, 22 Dec 2026 09:12:01 +0800
Authentication-Results: mx.example.com;
	spf=pass smtp.mailfrom=mailer.example.net;
	dkim=pass header.d=mailer.example.net;
	dmarc=pass header.from=mailer.example.net
DKIM-Signature: v=1; a=rsa-sha256; d=mailer.example.net; s=sel1;
	h=from:to:subject:date; bh=abc; b=def
From: "Example Billing" <billing@mailer.example.net>
Reply-To: accounts@other-domain.example
To: you@example.com
Subject: Your invoice is ready
Date: Mon, 22 Dec 2026 09:11:58 +0800
Message-ID: <9Kd1@mailer.example.net>`;

export default function EmailHeaderAnalyzerTool() {
  return (
    <DualTextShell
      inputLabel="Full message headers"
      outputLabel="Header analysis"
      inputPlaceholder={"Paste everything above the first blank line…"}
      initialInput={SAMPLE}
      rows={16}
      runLabel="Analyse headers"
      downloadName="header-analysis.txt"
      onRun={(input) => {
        const report = analyseHeaders(input);
        if (!report.ok) return report;
        return ok(formatHeaderReport(report.value));
      }}
      footer={
        <p className="text-xs text-muted-foreground">
          Folded lines are unfolded and the transport chain is listed newest hop first. Header values
          never leave the page — including the addresses of internal relays.
        </p>
      }
    />
  );
}
