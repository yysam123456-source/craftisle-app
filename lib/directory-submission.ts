import { prisma } from "./db";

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
 *
 * 2026-12-23 补充：这张表已正式声明在 prisma/schema.prisma（model
 * DirectorySubmission）。此前它不在 schema 里，被构建期的
 * `prisma db push --accept-data-loss` 当成孤儿表，每次部署都 DROP 一次，
 * 全靠这里这行 IF NOT EXISTS 自动重建 —— 数据每次清零重来。
 * 那行 db push 已从 vercel.json 移除；这里的建表语句保留作为新库自愈兜底，
 * 字段定义必须与 schema 同步修改。
 */

export interface DirectorySubmissionInput {
  name: string;
  url: string;
  description?: string;
  category?: string;
  githubUrl?: string;
  email?: string;
  /** 2027-01-02：投稿人自带的 logo / 截图 URL（Curated 规格：表单只加这一个可选字段） */
  assetUrl?: string;
}

let tableReady = false;

export async function ensureDirectorySubmissionTable(): Promise<void> {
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

/** 投稿附带素材表（2027-01-02）：不改既有表结构（运行时无 ALTER 权限），单独建表存投稿人给的 logo/截图 URL */
export async function ensureSubmissionAssetTable(): Promise<void> {
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS submission_asset (
      submission_id text PRIMARY KEY,
      asset_url     text NOT NULL DEFAULT '',
      updated_at    timestamptz NOT NULL DEFAULT now()
    )
  `);
}

export async function insertDirectorySubmission(
  input: DirectorySubmissionInput,
): Promise<string> {
  await ensureDirectorySubmissionTable();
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
  const assetUrl = (input.assetUrl ?? "").trim();
  if (assetUrl) {
    try {
      await ensureSubmissionAssetTable();
      await prisma.$executeRawUnsafe(
        `INSERT INTO submission_asset (submission_id, asset_url) VALUES ($1, $2)
         ON CONFLICT (submission_id) DO UPDATE SET asset_url = EXCLUDED.asset_url, updated_at = now()`,
        id,
        assetUrl,
      );
    } catch (e) {
      // 素材表写入失败不影响投稿主流程
      console.warn("Submission asset write skipped:", e);
    }
  }
  return id;
}

/** 仅管理侧使用；不要挂到公开 API，避免泄露提交者邮箱。 */
export async function countDirectorySubmissions(): Promise<number> {
  await ensureDirectorySubmissionTable();
  const rows = await prisma.$queryRawUnsafe<Array<{ n: bigint }>>(
    `SELECT count(*)::bigint AS n FROM directory_submission WHERE status = 'pending'`,
  );
  return Number(rows?.[0]?.n ?? 0);
}

export const SUBMISSION_STATUSES = [
  "pending",
  "triaged",
  "needs_info",
  "accepted",
  "rejected",
  "published",
  // 2027-01-02：上线后 30 天复验的两种后续状态
  "recheck_warn",
  "delisted",
] as const;
export type SubmissionStatus = (typeof SUBMISSION_STATUSES)[number];

/**
 * 投稿审核附注表（2027-01-01）
 *
 * 为什么另起一张表而不是给 directory_submission 加列：
 *   Cloudflare 运行时的数据库角色对既有表没有 ALTER 权限（实测 ALTER TABLE
 *   直接报错并让 /api/directory/submit 全线 503）；但 CREATE TABLE IF NOT EXISTS
 *   是通的（newsletter_subscriber / tool_kit / client_event 都是这么建的）。
 *   所以状态机的「给投稿者看的一句话 / 回信时间」放在这张新表里，原表一个字段都不动。
 */
export async function ensureSubmissionMetaTable(): Promise<void> {
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS submission_meta (
      submission_id text PRIMARY KEY,
      status        text NOT NULL DEFAULT '',
      note          text NOT NULL DEFAULT '',
      replied_at    timestamptz,
      updated_at    timestamptz NOT NULL DEFAULT now()
    )
  `);
}

export interface SubmissionMetaRow {
  status: string;
  note: string;
  repliedAt: Date | null;
}

export async function getSubmissionMeta(id: string): Promise<SubmissionMetaRow | null> {
  await ensureSubmissionMetaTable();
  const rows = await prisma.$queryRawUnsafe<Array<{ status: string; note: string; replied_at: Date | null }>>(
    `SELECT status, note, replied_at FROM submission_meta WHERE submission_id = $1 LIMIT 1`,
    id,
  );
  const r = rows?.[0];
  return r ? { status: r.status || "", note: r.note || "", repliedAt: r.replied_at ?? null } : null;
}

/** 更新投稿状态 + 给投稿者看的说明（管理侧 / 决策覆盖层用）。 */
export async function setSubmissionStatus(id: string, status: string, note = ""): Promise<boolean> {
  await ensureSubmissionMetaTable();
  if (!(SUBMISSION_STATUSES as readonly string[]).includes(status)) {
    throw new Error(`invalid status: ${status}`);
  }
  await prisma.$executeRawUnsafe(
    `INSERT INTO submission_meta (submission_id, status, note, updated_at)
     VALUES ($1, $2, $3, now())
     ON CONFLICT (submission_id) DO UPDATE SET status = $2, note = $3, updated_at = now()`,
    id,
    status,
    note.slice(0, 500),
  );
  return true;
}

/** 占位「已回信」——只有第一次（replied_at IS NULL）返回 true，保证回信只进 outbox 一次。 */
export async function claimReplySlot(id: string): Promise<boolean> {
  await ensureSubmissionMetaTable();
  await prisma.$executeRawUnsafe(
    `INSERT INTO submission_meta (submission_id, updated_at) VALUES ($1, now()) ON CONFLICT (submission_id) DO NOTHING`,
    id,
  );
  const rows = await prisma.$queryRawUnsafe<Array<{ submission_id: string }>>(
    `UPDATE submission_meta SET replied_at = now() WHERE submission_id = $1 AND replied_at IS NULL RETURNING submission_id`,
    id,
  );
  return !!rows?.length;
}
