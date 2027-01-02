#!/usr/bin/env python3
"""目录自动上线：把流水线判通过的投稿合并进 data/new-listings.json，并产出回执。

被 .github/workflows/directory-pipeline.yml 调用：
    python3 .github/scripts/directory_publish.py run.json outdir

输入 run.json = POST /api/directory/pipeline {action:"run"} 的响应
  · publish[]: 自动通过、等上线的条目
  · remove[]:  复验失败、等下架的条目
输出 outdir/:
  · published.json  [{submissionId, listingId, url}]  —— 交给 confirm 回调
  · removed.json    [{submissionId, listingId}]
  · changed         文件内容有任何变化 → "1"，否则 "0"
幂等：条目已在清单里（同 id 或同域名）→ 不重复插入，只进 published.json 等 confirm。
"""
import json
import os
import re
import sys
from datetime import datetime, timezone
from urllib.parse import urlparse

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
LISTINGS = os.path.join(ROOT, "data", "new-listings.json")
TOOLS = os.path.join(ROOT, "data", "tools.json")

CATEGORY_MAP = {
    "Design Tools": "Design",
    "Design": "Design",
    "Video Editing": "Video",
    "Video": "Video",
    "Development Tools": "Developer Tools",
    "Developer Tools": "Developer Tools",
    "API & Data": "API & Data",
    "AI Tools": "AI Tools",
    "Productivity": "Productivity",
    "Communication": "Communication",
    "File Storage": "File Storage",
    "Self-Hosted": "Self-Hosted",
    "Linux": "Linux",
    "Other": "Other",
}

# 每个提交分类对应的「站内最接近替代工具」（必须在 data/tools.json 里；不在表里的类目 = 不挂替代工具，别硬塞）
ALT_TOOL_BY_CATEGORY = {
    "AI Tools": "free-ai-api-finder",
    "Development Tools": "json-formatter",
    "Developer Tools": "json-formatter",
    "API & Data": "json-formatter",
    "Design Tools": "ai-image-editor",
    "Design": "ai-image-editor",
    "Productivity": "printable-weekly-schedule",
    "Communication": "text-translator",
    "File Storage": "ics-csv-converter",
    "Self-Hosted": "json-formatter",
}


def host_of(url: str) -> str:
    try:
        h = urlparse(url if "://" in url else "https://" + url).hostname or ""
        return h.lower()[4:] if h.lower().startswith("www.") else h.lower()
    except Exception:
        return ""


def main():
    if len(sys.argv) < 3:
        print("usage: directory_publish.py run.json outdir", file=sys.stderr)
        sys.exit(2)
    run_path, outdir = sys.argv[1], sys.argv[2]
    os.makedirs(outdir, exist_ok=True)

    run = json.load(open(run_path, encoding="utf-8"))
    data = json.load(open(LISTINGS, encoding="utf-8"))
    tools = json.load(open(TOOLS, encoding="utf-8"))
    listings = data.get("listings") or []

    publish = run.get("publish") or []
    remove = run.get("remove") or []

    changed = False
    published_out, removed_out = [], []
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")

    # ── 1) 下架 ─────────────────────────────────────────────
    removed_ids = set()
    for r in remove:
        lid = (r.get("listingId") or "").strip()
        sid = r.get("submissionId") or ""
        # 按 id 找；没有 id 时按投稿链接的域名兜底
        target = None
        if lid:
            target = next((l for l in listings if l.get("id") == lid), None)
        if target is None:
            sub = next((p for p in publish if p.get("submissionId") == sid), None)
            h = host_of(sub["url"]) if sub else ""
            if h:
                target = next((l for l in listings if host_of(l.get("url", "")) == h), None)
        if target is not None:
            listings.remove(target)
            removed_ids.add(target.get("id"))
            changed = True
        removed_out.append({"submissionId": sid, "listingId": target.get("id") if target else lid})

    # ── 2) 上线 ─────────────────────────────────────────────
    used_ids = {l.get("id") for l in listings}
    used_hosts = {host_of(l.get("url", "")) for l in listings}

    for p in publish:
        sid = p.get("submissionId") or ""
        url = (p.get("url") or "").strip()
        host = host_of(url)
        name = (p.get("name") or "").strip() or host or "Unnamed tool"
        raw_cat = (p.get("category") or "Other").strip()
        category = CATEGORY_MAP.get(raw_cat, raw_cat or "Other")
        score = p.get("score")
        score = float(score) if isinstance(score, (int, float)) else None
        grade = p.get("grade") or ""
        passed = int(p.get("passed") or 0)
        failed = int(p.get("failed") or 0)
        diag = p.get("diagnosis") or {}
        diag_verdict = (diag.get("verdict") or "").strip()
        diag_risks = int(diag.get("risks") or 0)
        diag_blockers = int(diag.get("blockers") or 0)
        diag_cov = diag.get("coveragePct")
        diag_un = int(diag.get("unmeasured") or 0)

        existing = None
        if host:
            existing = next((l for l in listings if host_of(l.get("url", "")) == host), None)
        if existing is not None:
            # 已经在清单里（上一轮已推上去）→ 只回执，不重复写
            published_out.append({"submissionId": sid, "listingId": existing.get("id"), "url": existing.get("url", url)})
            continue

        # listing id：suggestedId 优先，冲突加 -2/-3
        base = re.sub(r"[^a-z0-9]+", "-", (p.get("suggestedId") or name).lower()).strip("-") or "listing"
        base = base[:36]
        lid = base
        n = 2
        while lid in used_ids:
            lid = f"{base}-{n}"
            n += 1
        used_ids.add(lid)

        desc = re.sub(r"\s+", " ", (p.get("description") or "")).strip()
        # 替代工具：只给「类目有对应且真的存在」的站内工具；Other/未映射类目不硬塞不相关的
        alt = ALT_TOOL_BY_CATEGORY.get(raw_cat) or ""
        if alt and alt not in tools:
            alt = ""
        alt_name = tools.get(alt, {}).get("title", alt) if alt else ""

        # tagline：优先用投稿人自己的描述（20-200 字原样）；太长取首句；空才退回模板
        if 20 <= len(desc) <= 200:
            tagline = desc
        elif desc:
            first = re.split(r"(?<=[.!?。！？])\s+", desc)[0].strip()
            core = first if len(first) >= 24 else desc
            tagline = core[:180].rstrip() + ("…" if len(core) > 180 else "")
        else:
            tagline = "Free online tool added after automated IndexGuard checks."

        if score is not None:
            check_line = f"readiness score {score:.1f}/100{f' (grade {grade})' if grade else ''} — {passed} checks passed, {failed} issues found."
        else:
            verdict_txt = {"PASS": "no blocking or risk findings", "REVIEW": "no blocking (P0) findings", "REJECT": "blocking findings present"}.get(diag_verdict, "diagnostic report ready")
            check_line = (
                f"diagnosis {diag_verdict or 'REVIEW'} — {verdict_txt}; {diag_risks} risk note(s), {diag_blockers} blocking finding(s)"
                + (f"; rule coverage {diag_cov}%" if diag_cov is not None else "")
                + (f" ({diag_un} browser-runtime checks not measured by the server scan)" if diag_un else "")
                + f"; {passed} checks passed, {failed} findings."
            )
        editor_note = (
            f"{desc + ' ' if desc else ''}"
            f"Auto-checked on {today} with IndexGuard: {check_line}"
            + (
                f" Closest Craftisle alternative: {alt_name}."
                if alt_name
                else " No close Craftisle equivalent yet — browse the tool directory for similar utilities."
            )
        )

        listing = {
            "id": lid,
            "name": name,
            "url": url,
            "category": category,
            "tagline": tagline[:220],
            "editorNote": editor_note[:900],
            "addedAt": today,
        }
        if alt:
            listing["altTool"] = alt
        listings.append(listing)
        if host:
            used_hosts.add(host)
        changed = True
        published_out.append({"submissionId": sid, "listingId": lid, "url": url})

    if changed:
        data["listings"] = listings
        data["updatedAt"] = today
        with open(LISTINGS, "w", encoding="utf-8") as f:
            json.dump(data, f, ensure_ascii=False, indent=2)
            f.write("\n")

    json.dump(published_out, open(os.path.join(outdir, "published.json"), "w", encoding="utf-8"))
    json.dump(removed_out, open(os.path.join(outdir, "removed.json"), "w", encoding="utf-8"))
    open(os.path.join(outdir, "changed"), "w").write("1" if changed else "0")

    print(f"[directory_publish] publish={len(publish)} new_or_synced={len(published_out)} remove={len(remove)} changed={changed}")
    for d in run.get("triage", {}).get("details", []):
        print("  triage:", d)


if __name__ == "__main__":
    main()
