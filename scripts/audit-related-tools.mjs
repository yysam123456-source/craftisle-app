#!/usr/bin/env node
/**
 * audit-related-tools.mjs — 内链死链 / 孤儿页护栏
 *
 * 背景（DEBT-17 / DEBT-18）：lib/related-tools.ts 的 RELATED_TOOLS 里有 25 条指向
 * toolMeta 中不存在的 slug。app/tools/[tool]/page.tsx 设了 dynamicParams=false 且
 * 查不到 toolMeta 就 notFound() ⇒ 这些 URL 全部 404。而这些配置从来没被渲染过，
 * 所以线上一个死链都没暴露 —— 这类缺陷不会让构建失败、不会让 lint 报错，
 * 只能靠「配置 ↔ 数据」双向对齐检查发现（与 audit-page-matrix 同源思路）。
 *
 * 断言：
 *   1. RELATED_TOOLS 的 value 里不存在 toolMeta 之外的 slug（死链）
 *   2. RELATED_TOOLS 的每个 key 自身存在于 toolMeta（幽灵宿主）
 *   3. 输出所有入度为 0 的工具（孤儿页，内链是有向的：宿主 relatedTools 里的
 *      才是入站）
 *
 * 用法：node scripts/audit-related-tools.mjs  （或 pnpm/npm run audit:related）
 * 退出码：0 = 无死链；1 = 存在死链/幽灵宿主（可用于 CI 门禁）
 */

import path from "node:path";
import esbuild from "esbuild";

const ROOT = process.cwd();
const REL = "lib/related-tools.ts";

const fail = (msg) => {
  console.error(msg);
  process.exitCode = 1;
};

/** 用 esbuild 打包 + 内存加载，拿到真实的 RELATED_TOOLS / toolMeta 对象。
 *  不用正则解析 TS —— 正则会在字符串/注释/嵌套上误判，这不是能上生产的做法。 */
async function loadModule() {
  const out = await esbuild.build({
    entryPoints: [path.join(ROOT, REL)],
    bundle: true,
    write: false,
    format: "esm",
    platform: "node",
    target: "node18",
    // 让 "@/lib/..." 解析到项目根
    alias: { "@": ROOT },
    logLevel: "silent",
  });
  const code = out.outputFiles[0].text;
  const mod = await import(
    `data:text/javascript;base64,${Buffer.from(code).toString("base64")}`
  );
  return mod;
}

const mod = await loadModule();
const { RELATED_TOOLS, mergeRelatedTools } = mod;

// toolMeta 与 RELATED_TOOLS 在同一个 bundle 里，但 related-tools 不 re-export 它，
// 所以直接从 tools.ts 单独取（tools.ts 无 import，可直接 esbuild）。
const toolsOut = await esbuild.build({
  entryPoints: [path.join(ROOT, "lib/tools.ts")],
  bundle: true,
  write: false,
  format: "esm",
  platform: "node",
  target: "node18",
  logLevel: "silent",
});
const toolsCode = toolsOut.outputFiles[0].text;
const toolMeta = (
  await import(
    `data:text/javascript;base64,${Buffer.from(toolsCode).toString("base64")}`
  )
).toolMeta;
const imageToolIdsOut = await esbuild.build({
  entryPoints: [path.join(ROOT, "lib/image-tools/ids.ts")],
  bundle: true,
  write: false,
  format: "esm",
  platform: "node",
  target: "node18",
  logLevel: "silent",
});
const imageToolIds = (
  await import(
    `data:text/javascript;base64,${Buffer.from(imageToolIdsOut.outputFiles[0].text).toString("base64")}`
  )
).imageToolIds;

const VALID = new Set([
  ...Object.keys(toolMeta),
  ...(imageToolIds || []),
]);

console.log(
  `audit:related — toolMeta ${Object.keys(toolMeta).length} 条 / imageToolIds ${
    (imageToolIds || []).length
  } 条 / 有效 slug 合计 ${VALID.size} 条`
);
console.log(`audit:related — RELATED_TOOLS 配置条目 ${Object.keys(RELATED_TOOLS).length} 条\n`);

// ── 断言 0：地基漂移 ────────────────────────────────────────────────────
// 为什么需要这条：全部入度/死链结论都建立在「toolMeta 的 slug 集合」之上。
// 若有人新增或删除 slug，孤儿页判定会整体重算 —— 但旧版脚本只把条数打印出来、
// 不做断言，于是地基变了、报告照旧打印「孤儿页 0」，属于典型的静默失准。
// （与 seo-optimizer 的 audit:sitemap 同类问题：断言写太宽松 ⇒ 永远绿。）
// 基线可通过 AUDIT_RELATED_BASELINE 覆盖；确属预期的增删时，请连同本文件一起更新。
// 2026-12-16: 176 → 189。13 个新增 slug 来自工具站扩容（均为真实工具页，
// 已在 toolMeta 注册），属预期增长；旧基线让 SEO Cron 连续 5 天阻断。
// 2026-12-17: 189 → 190。新增 free-ai-api-finder（真实工具页，已注册 toolMeta + loader）。
// 2026-12-20: 190 → 195. B1 波次 1 前 5 条（InBrowser 整合批次 1：date-age-calculator /
// scientific-calculator / subtitle-converter / json-schema-validator / json-to-typescript-zod）。
// 2026-12-20: 195 → 200. B1 波次 1 后 5 条（json-ld-generator / utm-link-builder /
// color-converter / px-rem-em-converter / text-encoding-converter）。
// 2026-12-20: 200 → 205. B1 波次 2 前 5 条（extract-pdf-tables / pdf-to-markdown-converter /
// merge-csv-files / join-csv-files / json-repair）。
// 2026-12-20: 205 → 210. B1 波次 2 后 5 条（screen-recorder / webcam-test / email-validator /
// tip-calculator / photo-collage-maker）—— B1 首批 20 条收口。
// 2026-12-20: 210 → 213. B2 T06：共享底座（SvgSheetShell + 9 个 math kit）+ 3 条 SVG 试点
// （box-plot-maker / histogram-maker / number-line-generator）。
// 2026-12-20: 213 → 225. B2 T07：生活/健康/财务 12 条。
// 2026-12-20: 225 → 237. B2 T08：几何 + 线性代数 12 条。
// 2026-12-20: 237 → 249. B2 T09：数论 / 记数法 / LaTeX 12 条。
// 2026-12-20: 249 → 255. B2 T10：图表 / 几何生成 6 条 —— B2 数学 45 条收口。
// 2026-12-20: 255 → 265. B3 T12：动画 10 条（APNG 5 + ffmpeg 动画 WebP 5）。
// 2026-12-20: 265 → 271. B3 T13：SVG 4 条 + batch-image-converter + camera。
// 2026-12-20: 271 → 278. B3 T14：Canvas A 7 条（combiner / circle crop / quote / colour replacer /
// colour blindness / sharpener / perspective）。
// 2026-12-20: 278 → 283. B3 T15：Canvas B 5 条（redactor / stitcher / similar finder / ascii / aspect
// ratio）+ image-to-pixel 入站 —— B3 图像 28 条收口。
// 2026-12-20: 283 → 294. B4 T16：编码/URL/SEO 11 条（base16/base85/basic auth/cookie/
// URL 清洗/robots/sitemap/hreflang）。
// 2026-12-20: 294 → 305. B4 T17：口令/校验 11 条（Argon2 生成/验证、PBKDF2、scrypt、
// SRI、IMEI/ISBN/PRC ID/VIN 校验、前后缀、文本转二进制）——T17 收口。
// 2026-12-20: 305 → 316. B4 T18：颜色/字体/HTML/密钥/CSS/Markdown 11 条
// （对比度矩阵/调色板/ΔE00、字体查看/字形/子集/WOFF1、HTML 转 PNG、JWK PEM、CSS 优先级、Markdown 链接）。
// 2026-12-20: 316 → 327. B4 T19：i18n/文本视觉 11 条（简繁/排版/拼音、fancy text、
// 假名/NATO/韩文/IPA/参考文献、假名卡片、词云）。
// 2026-12-20: 327 → 335. B4 T20：收尾 8 条（本地字体簿/OPML/SAML 查看/站点地图比较/
// 商品 feed 校验/抽认卡/记事本/待办）——B4 Web/文本/口令派生 52 条全部收口。
// 2026-12-22: 335 → 343. B7 批次 1·网络寻址/端口/MIME/IDN 8 条（CIDR 合并排除、
// 2026-12-22: 343 → 347. B7 批次 2·Cache-Control 分析 / SPF 校验 / DMARC 生成 / magnet 解析 4 条。
// 2026-12-22: 347 → 351. B7 批次 3·邮件头分析 / DMARC 报告解读 / 区域文件解析 / torrent 元数据 4 条。
// 2026-12-22: 351 → 355. B7 批次 4·HAR 分析/对比/脱敏 与 pcap 摘要 4 条。四者互链。
// 2026-12-22: 355 → 358. B7 批次 5·X.509 证书读取 / 证书链分析 / SSH 公钥指纹 3 条（ASN.1 与 SHA-256 自实现，故条数少）。
//             四者互链并在 dmarc-record-generator、spf-record-validator 等既有页取得入站。
//             入站宿主：四者在彼此 relatedTools 内互链，并挂到 http-status、base64、hash、mime-type-lookup 等既有页。
// 下载耗时、IPv6 ULA、MAC↔EUI-64 双向、端口查询、MIME 查询、Punycode 转换）。
// 2026-12-22: 358 → 362. B7 批次 6·MAC 地址族 4 条（地址读取 / OUI 厂商查询 / 注册块查询 /
//             MAC↔IPv6 link-local）。厂商表逐条对权威查询服务核验后重建（95 条 MA-L + 2 条本地管理前缀），
//             块类型改由前缀长度推导（24/28/36 位 → MA-L/MA-M/MA-S）。
// 2026-12-22: 362 → 364. B7 批次 7·Chrome netlog 摘要 / CSR 生成（Web Crypto + DER 写入器，ASN.1 由 openssl 与 node crypto 双向核验）。
// 2026-12-22: 364 → 365. B7 批次 8·SSH 密钥生成（Web Crypto 三型，openssh-key-v1 容器由 ssh-keygen -y 与 -Y sign/verify 实测通过）。
// 2026-12-22: 365 → 366。新增 openpgp-signature-verifier（真实工具页，已注册 toolMeta + loader）。
// 2026-12-22: 366 → 367。新增 pgp-key-generator（同上）。
// 2026-12-22: 367 → 373。B5 批次 11：六个数据格式转换器（json↔toml / toml↔yaml / json↔jsonl / jsonl→csv）。
// 2026-12-22: 373 → 379。B5 批次 12：JSONPath / JSON Patch / JSON 脱敏 / Schema 生成 / Schema 示例 / JSONL 查看。
// 2026-12-22: 379 → 386。B11：设备与显示测试 7 条（设备信息 / PPI / 刷新率 / 鼠标 / 多点触控 / 尺子 / 手柄）。
// 2026-12-22: 386 → 392。B5 批次 14：JMESPath / Schema diff / XPath / XML→JSON / XSD 校验 / HTML 表格→CSV。
// 2026-12-22: 392 → 400。B5 批次 15：ISBN / UPC-EAN / VIN / 邮编 / 坐标 / 日期生成器，CSV 抽样与 CSV→HTML 表格。
// 2026-12-22: 400 → 403。B11 批次 16：Venn 图、DOT 预览、ER 图。
// 2026-12-22: 403 → 408。B11 批次 17：BPMN 查看/编辑/导 PDF、依赖树、语法树。
// 2026-12-22: 408 → 412。B11 批次 18：婚宴排桌、坏点检测、GPU 信息、渐变测试。
// 2026-12-22: 412 → 417。B5 批次 19：Shopify CSV 校验、邮寄标签、教室排座、CSV↔OFX。
// 2026-12-22: 417 → 419。B5 批次 20：CBOR/MessagePack 与二进制 plist 双向转换。
// 2026-12-22: 419 → 426。B6 批次 21：方格/横线/打印机测试纸、插舌盒刀模、PDF 信息/切块/去元数据。
// 2026-12-23: 426 → 431。B6 批次 22：PDF 裁剪、统一页面尺寸、出血检查、解除权限限制、小册子拼版。
// 2026-12-23: 431 → 435。B6 批次 23：PDF 文字提取、本地阅读器、页面转图、文字层比对。
// 2026-12-23: 435 → 438。B6 批次 24：PDF 内嵌附件提取、笔记本转 PDF、可填写表单生成。
// 2026-12-23: 438 → 441。B6 批次 25：表单字段转 xlsx、彩色转灰度、页面文字盖章。
// 2026-12-23: 441 → 443。补缺口：pdf-merge（博客与 7 处 related 一直指向它）与 svg-to-png-converter。
// 2026-12-23: 443 → 444。B6 批次 27：PDF 书签读写（大纲按扁平列表重建）。
// 2026-12-23: 444 → 450。B8 批次 28：WAV/信号/声道/ID3 六件（白噪声、测试信号、混单声道、倒放、声道拆分、MP3 标签）。
// 2026-12-23: 450 → 456。B8 批次 29：字幕质检、字幕漂移修正、时间码换算、频谱分析、麦克风检测、录音转 WAV。
// 2026-12-23: 456 → 462。B8 批次 30：EDL 转表、RT60 估算、双语字幕合流、按点切音频、播客章节、BPM 检测。
// 2026-12-23: 462 → 468。B8 批次 31：浏览器编解码能力矩阵、提词器、加性合成器、无损转 AIFF/WAV、视频缩略图总览、频谱门降噪。
// 2026-12-23: 468 → 473。B8 批次 32：MP4 元数据清理、频谱图、WSOLA 变速、移调、分镜表。
// 2026-12-23: 473 → 478。B8 批次 33：视频马赛克、波形/矢量示波器、CUE 分段试听、分镜板、DCP 包检查。
// 2026-12-23: 478 → 483。B8 批次 34：音画同步测量、MP4 字幕轨、MKV 轨道与字幕、烧字幕、视频水印。
// 2026-12-23: 483 → 487。B8 批次 35：ASS 样式预览、视频拼接、视频变速、音频播放器。
// 2026-12-23: 487 → 493。B9 批次 36：chmod 计算、env 转换、GS1 校验位、GS1 解析、Intel HEX 转 bin、二进制比对。
// 2026-12-23: 501 → 505。B9 批次 39：compose 校验、K8s 清单校验、GraphQL schema、HID 描述符。
// 2026-12-23: 505 → 509。B9 批次 40：R8 反混淆、时序图、APK 清单、APK 权限对比。
// 2026-12-23: 509 → 512。B9 批次 41：SQLite 导 SQL、描述文件查看、IPA 元数据。
// 2026-12-23: 512 → 517。B9 批次 42：SBOM 差异、许可证报告、译文校验、运放增益、伯德图。
// 2026-12-23: 517 → 519。B9 批次 43：直流电路求解、组合逻辑仿真。
// 2026-12-23: 519 → 521。B9 批次 44：工作簿逐格比对、按列拆表。
// 2026-12-23: 521 → 526。B10 批次 45：ICS 查看/转换/合并、事件生成、RRULE 展开。
// 2026-12-23: 526 → 530。B10 批次 46：IBAN、BIC、卡号、欧盟增值税号校验。
// 2026-12-23: 530 → 535。B10 批次 47：等额本息还款表、车贷、IRR、NPV、时薪年化。
// 2026-12-23: 535 → 540。B10 批次 48：ISO 周次、工时、世界时钟、播放速度、跑步配速。
// 2026-12-23: 540 → 546。B10 批次 49：账单分摊、折旧、电费、油费、储蓄目标、单价对比。
// 2026-12-23: 546 → 551。B10 批次 50：贷款对比、提前还清、退休测算、月度预算、净资产。
// 2026-12-23: 551 → 557。B10 批次 51：群账结清、债务顺序、股票收益、租金收益、会议时段、可打印月历。
// 2026-12-23: 557 → 563。B10 批次 52：农历换算、在线时钟、在线闹钟、可打印周计划、习惯打卡、轮班表。
// 2026-12-23: 563 → 569。B10 批次 53：电台时间码、结账对账、负债收入比、CSV 转 SQLite、曝光三角、焦距视角。
// 2026-12-23: 569 → 574。B10 批次 54：OFX 转 Excel、Excel 转 OFX、景深、量角器、图像直方图。
// 2026-12-23: 574 → 578。B10 批次 55：截图遮盖、照片联系表、被子布局、科研多面板图。
// 2026-12-23: 578 → 582。B3 批次 56：十字绣图、拼豆图、针织配色图、图像取点。
// 2026-12-23: 582 → 587。B8 批次 57：房间模态、BIP39 助记词、BIN/CUE 转 ISO、MDF 转 ISO、tldr。
// 2026-12-23: 587 → 590。B3 批次 58：图像转 Excel、LUT 预览、TextGrid 编辑器。
// 2026-12-23: 590 → 594。B3 批次 59：ABC/MusicXML 转图片与 PDF（VexFlow 排版）。
// 2026-12-23: 594 → 597。B3 批次 60：图片转 PDF、HEIC 转 JPG/PNG（补齐能力图悬空 slug）。
// 2026-12-24: 597 → 600。compress-pdf / video-to-gif / excel-to-json（补齐意图审计的三个内容缺口）。
// 2026-12-23: 497 → 501。B9 批次 38：OpenAPI 查看、规格差异、转 TypeScript、代码截图。
// 2026-12-23: 493 → 497。B9 批次 37：Dockerfile 审查、docker run 转 compose、卡诺图化简、Modbus RTU 解码。
const BASELINE = Number(process.env.AUDIT_RELATED_BASELINE || 600);
const actual = VALID.size;
if (actual !== BASELINE) {
  fail(
    `✗ 地基漂移：有效 slug 数 ${actual} != 基线 ${BASELINE}` +
      (actual > BASELINE ? `（新增 ${actual - BASELINE} 个）` : `（减少 ${BASELINE - actual} 个）`)
  );
  console.error(
    `    孤儿页/死链结论已按新集合重算，但请确认新增 slug 都已安排入站宿主：`
  );
  console.error(`    （若为预期增删，设 AUDIT_RELATED_BASELINE=${actual} 或更新本文件）`);
  console.error("");
} else {
  console.log(`✓ 断言 0：有效 slug 数与基线一致（${actual}）`);
}

// ── 断言 1&2：死链 + 幽灵宿主 ────────────────────────────────────────────
const deadLinks = [];   // value 里指向不存在 slug
const ghostHosts = [];  // key 本身不在 toolMeta 里（且不是 imageToolIds）
const selfRefs = [];     // 自己链自己

for (const [host, targets] of Object.entries(RELATED_TOOLS)) {
  if (!VALID.has(host)) ghostHosts.push(host);
  const seen = new Set();
  for (const t of targets) {
    if (seen.has(t)) continue;
    seen.add(t);
    if (!VALID.has(t)) {
      deadLinks.push({ host, target: t });
    } else if (t === host) {
      selfRefs.push({ host, target: t });
    }
  }
}

if (deadLinks.length) {
  fail(
    `✗ DEBT-18 死链 ${deadLinks.length} 条（指向 toolMeta 中不存在的 slug，线上 404）：`
  );
  for (const { host, target } of deadLinks) {
    console.error(`    ${host} -> ${target}`);
  }
  console.error("");
} else {
  console.log("✓ 断言 1：RELATED_TOOLS 无死链");
}

if (ghostHosts.length) {
  fail(`✗ 幽灵宿主 ${ghostHosts.length} 条（key 不在 toolMeta / imageToolIds 中）：`);
  for (const h of ghostHosts) console.error(`    ${h}`);
  console.error("");
} else {
  console.log("✓ 断言 2：RELATED_TOOLS 的 key 全部存在于 toolMeta");
}

if (selfRefs.length) {
  fail(`✗ 自指 ${selfRefs.length} 条（工具链接到自己）：`);
  for (const { host } of selfRefs) console.error(`    ${host} -> ${host}`);
  console.error("");
}

// ── 断言 3：孤儿页（入度 = 0）────────────────────────────────────────────
// 权威判据：**渲染出来的**互链。ToolDetailSections 走 mergeRelatedTools()，
// 它合并 meta.relatedTools（精选，优先）与 RELATED_TOOLS/同分类兜底（补位），
// 并去重、剔除自身、过滤非法 slug。所以这里直接调同一个函数 —— 断言的是
// 用户真实看到的链接图，而不是某份没人调用的配置。
// 注意方向：out.get(host) 是 host **指向**的那批工具（出边），
// 入度必须反过来累加到 target 上——写反了会把出度当入度，孤儿页永远算成 0。
const out = new Map(); // host -> [target]
for (const id of VALID) {
  out.set(id, mergeRelatedTools(id, toolMeta[id]?.relatedTools, 8));
}

const inDeg = new Map();
for (const id of VALID) inDeg.set(id, 0);
for (const targets of out.values()) {
  for (const t of targets) inDeg.set(t, (inDeg.get(t) || 0) + 1);
}

const orphans = [...inDeg.entries()]
  .filter(([, d]) => d === 0)
  .map(([id]) => id)
  .sort();

console.log(
  `\n入度统计：0 入度（孤儿页）${orphans.length} 个 / 共 ${VALID.size} 个工具`
);
if (orphans.length) {
  const lines = [];
  for (let i = 0; i < orphans.length; i += 6) {
    lines.push("    " + orphans.slice(i, i + 6).join(", "));
  }
  console.log(lines.join("\n"));
} else {
  console.log("    （无孤儿页）");
}

// 低入度（1-2）作为观察项输出，不计入失败
const low = [...inDeg.entries()]
  .filter(([, d]) => d > 0 && d <= 2)
  .map(([id, d]) => `${id}(${d})`)
  .sort();
console.log(`\n低入度（1-2 入站，观察项）${low.length} 个：`);
for (let i = 0; i < low.length; i += 6) {
  console.log("    " + low.slice(i, i + 6).join(", "));
}

console.log(
  `\n${process.exitCode ? "✗ audit:related FAILED" : "✓ audit:related PASSED"}`
);
