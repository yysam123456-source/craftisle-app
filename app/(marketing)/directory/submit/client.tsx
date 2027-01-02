"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  GlassCard
} from "@/components/ui/glass-card";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, Send, CheckCircle } from "lucide-react";

const CATEGORIES = [
  "AI Tools",
  "Development Tools",
  "Design Tools",
  "Productivity",
  "Communication",
  "File Storage",
  "Self-Hosted",
  "API & Data",
  "Other",
];

/**
 * 2026-12-29：本页 RUM INP p75 696ms（poor，87 个交互样本 / 410 次 PV），
 * 是全站 INP 最大的真实来源。根因不是「提交等网络」，而是打字时的重渲染：
 * 原实现 6 个字段全部受控，每个字符都 setForm({ ...form, x }) 浅拷贝整个对象，
 * 触发整页重渲染 —— 而表单外层是 GlassCard（backdrop-blur-xl，24px 背景模糊），
 * 移动端 4x CPU 下每次按键都要重新合成一遍毛玻璃，单次「处理+呈现」可达数百毫秒。
 *
 * 改法：改成非受控表单（FormData 取值），打字期间零 setState、零重渲染，
 * backdrop-filter 只在首帧绘制一次。视觉与交互完全不变，required 校验仍在。
 */
export default function SubmitResourcePage() {
  const router = useRouter();
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [sentName, setSentName] = useState("");
  const [sentId, setSentId] = useState("");
  const [copied, setCopied] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formEl = e.currentTarget;
    const fd = new FormData(formEl);
    const payload = {
      name: String(fd.get("name") ?? "").trim(),
      url: String(fd.get("url") ?? "").trim(),
      description: String(fd.get("description") ?? "").trim(),
      category: String(fd.get("category") ?? "").trim(),
      githubUrl: String(fd.get("githubUrl") ?? "").trim(),
      email: String(fd.get("email") ?? "").trim(),
    };

    setError("");
    if (!payload.name || !payload.url) {
      setError("Resource name and URL are required.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/directory/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Submission failed");
      }
      const data = await res.json().catch(() => ({}));
      setSentName(payload.name);
      setSentId(typeof data?.id === "string" ? data.id : "");
      try {
        if (data?.id) {
          localStorage.setItem("craftisle-last-submission-id", String(data.id));
          // /my「我的投稿」列表：只存回执号 + 名称 + 链接 + 时间，最多 20 条
          const key = "craftisle-my-submissions";
          const prev = JSON.parse(localStorage.getItem(key) || "[]");
          const list = Array.isArray(prev) ? prev : [];
          const next = [{ id: String(data.id), name: payload.name, url: payload.url, at: Date.now() }, ...list.filter((x: any) => x?.id !== data.id)].slice(0, 20);
          localStorage.setItem(key, JSON.stringify(next));
        }
      } catch {
        /* ignore */
      }
      setSubmitted(true);
    } catch (err: any) {
      setError(err.message || "Submission failed. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  if (submitted) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-20 text-center">
        <CheckCircle className="w-16 h-16 text-green-500 mx-auto mb-6" />
        <h1 className="text-3xl font-bold mb-4">Submission Received!</h1>
        <p className="text-gray-600 mb-4 max-w-md mx-auto">
          Thank you for submitting <strong>{sentName}</strong>. Our automated checker
          (IndexGuard) scans your page and emails you the result with a full score report —
          usually within the hour. No action needed from you.
        </p>
        {sentId && (
          <div className="mx-auto mb-8 max-w-md rounded-xl border bg-muted/30 px-4 py-3 text-left">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Your receipt id</p>
            <div className="mt-1 flex items-center justify-between gap-2">
              <code className="truncate font-mono text-sm">{sentId}</code>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(sentId).then(() => {
                    setCopied(true);
                    setTimeout(() => setCopied(false), 1600);
                  }).catch(() => {});
                }}
                className="shrink-0 rounded-md border bg-background px-2.5 py-1 text-xs font-medium hover:bg-muted"
              >
                {copied ? "Copied" : "Copy"}
              </button>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              Save this — it's all you need to check review status, no account required.
            </p>
          </div>
        )}
        <div className="flex flex-wrap gap-4 justify-center">
          {sentId && (
            <button
              onClick={() => router.push(`/directory/submit/status?id=${encodeURIComponent(sentId)}`)}
              className="px-6 py-2 bg-primary text-white rounded-lg hover:bg-primary/90"
            >
              Check status
            </button>
          )}
          <button
            onClick={() => router.push("/directory")}
            className="px-6 py-2 border rounded-lg hover:bg-gray-50"
          >
            Back to Directory
          </button>
          <button
            onClick={() => setSubmitted(false)}
            className="px-6 py-2 bg-primary text-white rounded-lg hover:bg-primary/90"
          >
            Submit Another
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto px-4 py-12">
      {/* 面包屑 */}
      <button
        onClick={() => router.back()}
        className="inline-flex items-center gap-2 text-sm text-gray-500 hover:text-gray-900 mb-6"
      >
        <ArrowLeft className="w-4 h-4" />
        Back
      </button>

      <h1 className="text-3xl font-bold mb-2">Submit a Resource</h1>
      <p className="text-gray-600 mb-8">
        Know a great free or open-source tool? Share it with the Craftisle community.
      </p>

      <GlassCard className="p-8">
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* 资源名称 */}
          <div>
            <label className="block text-sm font-medium mb-1" htmlFor="sub-name">
              Resource Name <span className="text-red-500">*</span>
            </label>
            <input
              id="sub-name"
              name="name"
              type="text"
              required
              placeholder="e.g. VS Code"
              className="w-full border rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-primary/50"
            />
          </div>

          {/* URL */}
          <div>
            <label className="block text-sm font-medium mb-1" htmlFor="sub-url">
              Website URL <span className="text-red-500">*</span>
            </label>
            <input
              id="sub-url"
              name="url"
              type="url"
              required
              placeholder="https://..."
              className="w-full border rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-primary/50"
            />
          </div>

          {/* 描述 */}
          <div>
            <label className="block text-sm font-medium mb-1" htmlFor="sub-desc">Description</label>
            <textarea
              id="sub-desc"
              name="description"
              rows={3}
              placeholder="What does this tool do? Why is it useful?"
              className="w-full border rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-primary/50 resize-none"
            />
          </div>

          {/* 分类 */}
          <div>
            <label className="block text-sm font-medium mb-1" htmlFor="sub-cat">Category</label>
            <select
              id="sub-cat"
              name="category"
              defaultValue=""
              className="w-full border rounded-lg px-4 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-primary/50"
            >
              <option value="">Select a category...</option>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>

          {/* GitHub URL */}
          <div>
            <label className="block text-sm font-medium mb-1" htmlFor="sub-gh">
              GitHub URL <span className="text-gray-400 text-xs">(optional)</span>
            </label>
            <input
              id="sub-gh"
              name="githubUrl"
              type="url"
              placeholder="https://github.com/owner/repo"
              className="w-full border rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-primary/50"
            />
          </div>

          {/* 邮箱 */}
          <div>
            <label className="block text-sm font-medium mb-1" htmlFor="sub-email">
              Your Email <span className="text-gray-400 text-xs">(optional, for updates)</span>
            </label>
            <input
              id="sub-email"
              name="email"
              type="email"
              placeholder="you@example.com"
              className="w-full border rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-primary/50"
            />
          </div>

          {/* 错误提示 */}
          {error && (
            <div className="text-red-600 text-sm bg-red-50 border border-red-200 rounded-lg px-4 py-2">
              {error}
            </div>
          )}

          {/* 提交按钮 */}
          <button
            type="submit"
            disabled={loading}
            className="w-full bg-primary text-white py-3 rounded-lg font-medium hover:bg-primary/90 disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {loading ? "Submitting..." : <>Submit Resource <Send className="w-4 h-4" /></>}
          </button>
        </form>
      </GlassCard>

      {/* 说明 */}
      <p className="text-xs text-gray-400 mt-6 text-center">
        By submitting, you agree that the resource is free or open-source.
        We review all submissions before publishing.
      </p>
    </div>
  );
}
