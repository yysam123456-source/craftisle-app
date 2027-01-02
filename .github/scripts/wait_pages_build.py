#!/usr/bin/env python3
"""等 Cloudflare Pages 对某个 commit 的构建 check-run 完成。

用法：python3 .github/scripts/wait_pages_build.py <sha> <timeout_minutes>
环境变量：GH_TOKEN（GitHub Actions 自带 GITHUB_TOKEN）、GITHUB_REPOSITORY（owner/repo）

退出码：0 = 构建成功（或超时仍未确认，只打 warning 不阻断）；1 = 构建明确失败。
Cloudflare Pages 的 check-run 名称为 "Cloudflare Pages"，通常在构建结束后才出现为 completed。
"""
import json
import os
import sys
import time
import urllib.request


def get_json(url: str, token: str):
    req = urllib.request.Request(url, headers={"Authorization": f"Bearer {token}", "Accept": "application/vnd.github+json"})
    with urllib.request.urlopen(req, timeout=20) as r:
        return json.loads(r.read().decode("utf-8"))


def main():
    sha = sys.argv[1]
    timeout_min = float(sys.argv[2]) if len(sys.argv) > 2 else 20.0
    token = os.environ.get("GH_TOKEN") or os.environ.get("GITHUB_TOKEN") or ""
    repo = os.environ.get("GITHUB_REPOSITORY") or ""
    if not (sha and token and repo):
        print("missing sha / token / repo", file=sys.stderr)
        sys.exit(2)
    url = f"https://api.github.com/repos/{repo}/commits/{sha}/check-runs"
    deadline = time.time() + timeout_min * 60
    attempt = 0
    while time.time() < deadline:
        attempt += 1
        try:
            d = get_json(url, token)
            runs = [
                r
                for r in d.get("check_runs", [])
                if "pages" in (r.get("name", "") + " " + str(r.get("app", {}).get("slug", ""))).lower()
            ]
            if runs:
                r = runs[0]
                status, concl = r.get("status"), r.get("conclusion")
                print(f"attempt {attempt}: Cloudflare Pages status={status} conclusion={concl}", flush=True)
                if status == "completed":
                    if concl == "success":
                        sys.exit(0)
                    print(f"::error::Cloudflare Pages build conclusion={concl} details={r.get('details_url','')}", flush=True)
                    sys.exit(1)
            else:
                print(f"attempt {attempt}: no Cloudflare Pages check-run yet", flush=True)
        except Exception as e:  # noqa: BLE001
            print(f"attempt {attempt}: poll error {e}", flush=True)
        time.sleep(30)
    print(f"::warning::Cloudflare Pages build not confirmed within {timeout_min:.0f} min — continuing", flush=True)
    sys.exit(0)


if __name__ == "__main__":
    main()
