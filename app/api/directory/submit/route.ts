import { NextRequest, NextResponse } from "next/server";
import { writeFileSync, readFileSync, existsSync } from "fs";
import { join } from "path";

import { insertDirectorySubmission } from "@/lib/directory-submission";

const SUBMISSIONS_FILE = join(
  process.cwd(),
  "public",
  "data",
  "pending-submissions.json",
);

interface Submission {
  id: string;
  name: string;
  url: string;
  description: string;
  category: string;
  githubUrl: string;
  email: string;
  submittedAt: string;
  status: "pending" | "approved" | "rejected";
}

function loadSubmissions(): Submission[] {
  try {
    if (!existsSync(SUBMISSIONS_FILE)) return [];
    const raw = readFileSync(SUBMISSIONS_FILE, "utf-8");
    return JSON.parse(raw) as Submission[];
  } catch {
    return [];
  }
}

function saveSubmissions(data: Submission[]) {
  writeFileSync(
    SUBMISSIONS_FILE,
    JSON.stringify(data, null, 2),
    "utf-8",
  );
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { name, url, description, category, githubUrl, email } = body;

    if (!name || !url) {
      return NextResponse.json(
        { error: "Resource name and URL are required." },
        { status: 400 },
      );
    }

    // Basic URL validation
    try { new URL(url); } catch {
      return NextResponse.json(
        { error: "Invalid URL." },
        { status: 400 },
      );
    }

    const submissions = loadSubmissions();
    const newSubmission: Submission = {
      id: `subm_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      name: name.trim(),
      url: url.trim(),
      description: (description || "").trim(),
      category: category || "Other",
      githubUrl: (githubUrl || "").trim(),
      email: (email || "").trim(),
      submittedAt: new Date().toISOString(),
      status: "pending",
    };

    submissions.push(newSubmission);

    // 2026-12-21: 先落 Postgres。Vercel 生产文件系统只读，此前的
    // writeFileSync 会让每次提交都 500（真实用户已反馈）。
    try {
      await insertDirectorySubmission({
        name: newSubmission.name,
        url: newSubmission.url,
        description: newSubmission.description,
        category: newSubmission.category,
        githubUrl: newSubmission.githubUrl,
        email: newSubmission.email,
      });
    } catch (dbErr) {
      console.error("Submission DB write failed, falling back to file:", dbErr);
      // 本地开发或 DB 降级时仍保留文件落盘（/tmp 在生产可写）
      try {
        saveSubmissions(submissions);
      } catch (fileErr) {
        console.error("Submission file fallback failed:", fileErr);
        return NextResponse.json(
          { error: "Submission could not be stored. Please email us instead." },
          { status: 503 },
        );
      }
    }

    return NextResponse.json({ success: true, id: newSubmission.id });
  } catch (err: any) {
    console.error("Submission error:", err);
    // 临时诊断：带 x-ops-debug 头时回显错误原因（验证完即删除）
    const dbg = req.headers.get("x-ops-debug") === "craftisle-ops-2026";
    return NextResponse.json(
      {
        error: "Internal server error.",
        ...(dbg ? { detail: String(err?.message || err).slice(0, 400) } : {}),
      },
      { status: 500 },
    );
  }
}
