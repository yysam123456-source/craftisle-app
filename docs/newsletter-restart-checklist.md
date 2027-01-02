# Newsletter 重启前置清单（B8 · 2027-01-03）

现状（2027-01-03 核实）：全站**已无 `/api/subscribe` 前端调用点**；`/api/subscribe` 与相关表已冻结（B2 白名单保留 `subscribe` 事件名，订阅前端未接）。B1–B10 不重启订阅，本清单列的是**重启前**必须先满足的条件，以及最小重启路径。

## 前置条件（全部满足才可开订阅）

1. **同意与披露**：`/privacy` 与 `/cookie-policy` 已列明邮件用途、频率、退订方式与数据保留期（每封含 1-click unsubscribe + List-Unsubscribe 头）。
2. **发信域名与信誉**：Resend 域名（`craftisle.com`）SPF/DKIM/DMARC 全绿（`tools/check_credentials.py` 或 Resend dashboard 核对）；从 `hello@craftisle.com` 发，不用 `onboarding@resend.dev`。
3. **退订链路**：退订 token 可验证（HMAC），退订后 24h 内停发；硬退信自动进入抑制名单。
4. **内容节奏**：至少 4 期已写好的存量内容（避免开订阅就断更）；每期模板统一：1 个工具更新 + 1 个目录更新 + 1 篇博客。
5. **数据合规**：订阅记录仅存 email + 时间戳 + 来源页；GDPR 要求可导出/删除。
6. **入口**：先在 `/blog` 文末放「Get the monthly recap」轻量表单；验证 2 期打开率 ≥25%、退订率 <2% 再考虑全站挂。

## 最小重启路径（按顺序）

1. 恢复 `app/api/subscribe/route.ts`（或新建）+ 订阅表 + 双确认邮件（double opt-in）。
2. 在 `content/blog` 文章页尾与 footer 加入口（Feature flag：`NEWSLETTER_ENABLED`）。
3. 用 Resend Broadcast 发第 1 期，观察送达率（≥98%）、打开率、退订。
4. 稳定 2 期后再进首页。

## 不做的事

- 不群发冷名单；不做「导入外部邮箱」；不在没有退订链接的情况下发。
