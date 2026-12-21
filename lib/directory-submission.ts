import "server-only";

import { prisma } from "@/lib/db";

/**
 * 目录资源提交落库（2026-12-21）
 *
 * 背景：原实现把提交写进 `public/data/pending-submissions.json`，
 * 但 Vercel 生产环境文件系统只读（除 /tmp），`writeFileSync` 必然抛
 * EROFS，用户点 "Submit Resource" 一律 500（真实用户 Luca Dessena
 * 于 2026-12-21 反馈）。这里改为落 Postgres（Neon），文件写入仅作为
 * 本地开发回退。
 *
 * 用 `CREATE TABLE IF NOT EXISTS` 而不是 Prisma migration：线上库已存在
 * 且承载 auth/meta 等表，跑 migrate deploy 的风险高于收益；本表结构简单，
 * 幂等建表足够。
 */

export interface DirectorySubmissionInput {
  name: string;
  url: string;
  description?: string;
  category?: string;
  githubUrl?: string;
  email?: string;
}

let tableReady = false;

async function ensureTable(): Promise<void> {
  if (tableReady) return;
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS directory_submission (
      id            text PRIMARY KEY,
      name          text NOT NULL,
      url           text NOT NULL,
      description   text NOT NULL DEFAULT '',
      category      text NOT NULL DEFAULT 'Other',
      github_url    text NOT NULL DEFAULT '',
      email         text NOT NULL DEFAULT '',
      submitted_at  timestamptz NOT NULL DEFAULT now(),
      status        text NOT NULL DEFAULT 'pending'
    )
  `);
  tableReady = true;
}

export async function insertDirectorySubmission(
  input: DirectorySubmissionInput,
): Promise<string> {
  await ensureTable();
  const id = `subm_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  await prisma.$executeRawUnsafe(
    `INSERT INTO directory_submission
       (id, name, url, description, category, github_url, email, status)
     VALUES ($1, $2, $3, $4, $5, $6, $7, 'pending')`,
    id,
    input.name,
    input.url,
    input.description ?? "",
    input.category ?? "Other",
    input.githubUrl ?? "",
    input.email ?? "",
  );
  return id;
}

/** 仅管理侧使用；不要挂到公开 API，避免泄露提交者邮箱。 */
export async function countDirectorySubmissions(): Promise<number> {
  await ensureTable();
  const rows = await prisma.$queryRawUnsafe<Array<{ n: bigint }>>(
    `SELECT count(*)::bigint AS n FROM directory_submission WHERE status = 'pending'`,
  );
  return Number(rows?.[0]?.n ?? 0);
}
