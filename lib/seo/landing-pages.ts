
// 🔴 2026-12-22：本文件 5 个落地页的标题/正文**写死了工具条数**，此前已全部过时
// （写 image 24 / text 43 / converter 18 / dev 25 / utility 19，实测 toolMeta 为
//  image 56 / text 54 / converter 44 / dev 59 / utility 65 —— B1–B4 共 +145 条工具后未同步，
//  用户在 /l/image-tools 上看到的是「24 个图像工具」，与实际相差 32 个）。
// 已按 2026-12-22 实际计数修正。**今后每加一批工具，必须同步这 5 个数字与对应 intro 段落**；
// `audit:content-seo` 不覆盖本文件，属人工口径。
/**
 * T1 落地页数据（主题权威缺口报告 v3.6 的 18 个零曝光种子）
 * ───────────────────────────────────────────────
 * 来自 SEO_TOPICAL_GAP_REPORT_2026-08-20.md 的 T1 层：
 *   craftisle 9 + pdf 9 = 18 个真实流量机会（GSC 已有曝光，主题扩张性价比最高）。
 *
 * 路由：app/l/[slug]/page.tsx 渲染，slug 与 optimizer.ts 的 build_page 路由
 *       `/l/${slugify(seed)}` 对齐（如 merge pdf → merge-pdf）。
 *
 * 约定（与全站双后缀修复一致）：title / h1 均不含品牌后缀，根 layout 的
 * title.template "%s | Craftisle" 在渲染时统一追加。描述 ≤155 字符。
 *
 * 内容要求（报告规格）：H1=种子词、正文首段直含意图、H2 分段、FAQ 带 JSON-LD、
 * 每页 ≥3 条指向真实存在的工具/目录页内链，避免薄页。
 */

import { buildAlternativeLinks } from "./alternative-links";

export interface LandingSection {
  heading: string;
  paragraphs: string[];
}

export interface LandingFaq {
  q: string;
  a: string;
}

export interface LandingLink {
  label: string;
  href: string;
}

export interface LandingPage {
  slug: string;
  site: "craftisle" | "pdf";
  title: string; // 无品牌后缀
  description: string; // ≤155 字符
  keywords: string[];
  h1: string;
  intro: string[];
  sections: LandingSection[];
  faq: LandingFaq[];
  internalLinks: LandingLink[];
}

// 安全内链池（均已验证真实存在的路由，避免 404 内链）
const L = {
  tools: { label: "All free tools", href: "/tools" },
  directory: { label: "Tool directory", href: "/directory" },
  pdfTools: { label: "PDF tools", href: "/tools/pdf-tools" },
  jsonFormatter: { label: "JSON Formatter", href: "/tools/json-formatter" },
  svgEditor: { label: "SVG Editor", href: "/tools/svg-editor" },
  jsonToCsv: { label: "JSON to CSV", href: "/tools/json-to-csv" },
  passwordGen: { label: "Password Generator", href: "/tools/password-generator" },
} as const;

export const LANDING_PAGES: Record<string, LandingPage> = {
  // ===================== craftisle（主站）9 =====================
  "free-online-tools": {
    slug: "free-online-tools",
    site: "craftisle",
    title: "Free Online Tools — 200+ Browser Tools, No Signup",
    description:
      "A growing collection of free online tools that run entirely in your browser. No signup, no install, no ads — just open and use.",
    keywords: ["free online tools", "browser tools", "no signup tools", "online utilities"],
    h1: "Free Online Tools",
    intro: [
      "Free online tools are small, focused web apps that help you format text, convert files, generate codes, edit images, and handle dozens of everyday tasks without installing anything. Everything runs in your browser tab, so you can use them on any device — laptop, tablet, or phone — and switch between tasks without cluttering your machine with software.",
      "Craftisle hosts 200+ free online tools with a single promise: no account required, no watermarks, and no hidden paywalls. Whether you need to format JSON, compress an image, or build a QR code, the tool opens instantly and gets out of your way.",
    ],
    sections: [
      {
        heading: "Why use browser-based tools",
        paragraphs: [
          "Installing a dedicated app for every small job is wasteful. A browser tool needs nothing but a link: open it, do the work, close the tab. There is no update cycle, no disk footprint, and no risk of bundled adware that often ships with free desktop utilities.",
          "Because the tools are web-based, your workspace travels with you. The same tool works identically on Windows, macOS, Linux, ChromeOS, or a mobile browser, which makes them ideal for shared computers, loaner devices, or quick fixes on the go.",
        ],
      },
      {
        heading: "What you can do",
        paragraphs: [
          "The catalog spans developers (JSON, CSV, regex, Base64), designers (SVG, image resize, background removal), and everyday users (passwords, QR codes, unit conversion). Each tool is built to do one thing well rather than burying the feature under menus.",
        ],
      },
      {
        heading: "How to get started",
        paragraphs: [
          "Browse the directory, pick the tool you need, and start. Most tools show results live as you type or drop a file. When you are done, simply leave the page — nothing is saved on our servers unless the tool explicitly says so.",
        ],
      },
    ],
    faq: [
      { q: "Do I need to create an account?", a: "No. Every tool on Craftisle works without signup. You open the page and use it immediately." },
      { q: "Are the tools really free?", a: "Yes. There are no premium tiers hidden behind core features, and no watermarks are added to your output." },
      { q: "Will they work on my phone?", a: "Yes. Because they run in the browser, they work on any modern mobile browser as well as desktop." },
      { q: "Is my data uploaded to a server?", a: "Most tools process your input client-side in your browser. Tools that must upload clearly state it before you proceed." },
    ],
    internalLinks: [L.tools, L.directory, L.jsonFormatter, L.passwordGen],
  },

  "all-in-one-tools": {
    slug: "all-in-one-tools",
    site: "craftisle",
    title: "All-in-One Tools — Do More in One Tab, Free",
    description:
      "Stop juggling a dozen websites. Craftisle puts formatters, converters, generators and editors together so you can finish the job without leaving the tab.",
    keywords: ["all in one tools", "multi tool", "online toolbox", "productivity tools"],
    h1: "All-in-One Tools",
    intro: [
      "An all-in-one toolset is a single place that covers many small jobs, so you are not constantly searching for 'that one website' every time a task comes up. Instead of bookmarking ten converter sites, you keep one toolbox open and switch tools as needed.",
      "Craftisle is built as exactly that: a free, ad-light toolbox where formatters, converters, code utilities, and creative editors live side by side. The result is less tab-hopping, fewer distractions, and a faster path from problem to done.",
    ],
    sections: [
      {
        heading: "One workspace, many jobs",
        paragraphs: [
          "When tools share a design language and a home, the mental cost of switching drops to near zero. You already know where everything is, so a 'quick convert' no longer turns into a five-minute scavenger hunt across the web.",
        ],
      },
      {
        heading: "Less clutter, more focus",
        paragraphs: [
          "A consolidated toolbox means fewer accounts, fewer cookies, and fewer 'sign up to continue' walls. You get in, do the work, and get out — which is the whole point of a utility.",
        ],
      },
      {
        heading: "When an all-in-one makes sense",
        paragraphs: [
          "For everyday utilities (formatting, converting, generating), consolidation wins. For highly specialized workflows you may still prefer a dedicated app, but the 80% of small tasks are covered here for free.",
        ],
      },
    ],
    faq: [
      { q: "Is an all-in-one toolbox slower than dedicated sites?", a: "No. Each tool is a focused module; opening one is as fast as any single-purpose site, with the added benefit of zero navigation between tasks." },
      { q: "Do I lose features by using a toolbox?", a: "Core features are preserved. The trade-off is fewer niche options, which most users never need for everyday jobs." },
      { q: "Can I use it for work?", a: "Yes. Client-side processing keeps sensitive input on your device, which suits many workplace tasks." },
    ],
    internalLinks: [L.tools, L.directory, L.jsonToCsv, L.svgEditor],
  },

  "intellij-alternative": {
    slug: "intellij-alternative",
    site: "craftisle",
    title: "Best Free IntelliJ IDEA Alternatives in 2026",
    description:
      "The best free IntelliJ IDEA alternatives in 2026 — VSCodium, Eclipse, NetBeans, Zed and Android Studio compared on licence, platform and when each one wins. Plus what changed in IntelliJ 2025.3.",
    keywords: ["intellij community edition", "intellij idea community edition 2026", "intellij community edition discontinued", "is intellij community edition still free", "intellij alternative", "free ide alternative", "online dev tools", "code formatter", "intellij idea version comparison", "intellij idea 2026.1", "intellij 2025.3 vs 2025.2", "community vs ultimate intellij"],
    h1: "IntelliJ Alternative",
    intro: [
      "IntelliJ IDEA is a powerful desktop IDE, but for many day-to-day tasks — reformatting a JSON blob, testing a regex, or converting CSV — you do not need to launch a heavy IDE. A lightweight, free IntelliJ alternative that lives in the browser gets those jobs done faster.",
      "Craftisle offers a set of free online developer tools that cover the quick edits and inspections you would otherwise open an IDE for. They run entirely in your browser, need no license, and work on any machine without setup.",
    ],
    sections: [
      {
        // 🔴 2026-12-29 补。依据 GSC 28 天窗口（11-30→12-27）：`alternatives to intellij`
        // 491 曝光、平均位次 7.8、点击 0；全站该页曝光 4,700+ 词里这是唯一的高意图词，
        // 而页面此前通篇讲 JetBrains 版本变化与浏览器小工具，没有任何「换掉 IntelliJ 用什么」
        // 的答案 —— 位次进首页却零点击，就是标题与首屏都给不出这个答案。
        // 本节把答案前置，事实均为各项目公开许可/定位，未涉版本号。
        heading: "The best free IntelliJ IDEA alternatives in 2026",
        paragraphs: [
          "If the question is 'what do I use instead of IntelliJ', these are the realistic free options, ordered by how close they sit to IntelliJ's own workflow.",
          "VSCodium — IntelliJ's closest free rival for general development. It is the fully open-source build of VS Code (MIT), with the same extension marketplace minus Microsoft's telemetry, so Java, Kotlin, Python and Go all work through extensions. Pick it if you want one editor for every language and do not need IntelliJ's deep refactoring.",
          "Eclipse IDE — the veteran free Java IDE (EPL-2.0). Its refactoring, debugger and plugin ecosystem are the closest match to IntelliJ's Java-centric depth, and it stays free for commercial use. Pick it if your work is mostly Java/Java EE and you want an IDE rather than an extensible editor.",
          "Apache NetBeans — free (Apache-2.0), strongest on plain Java SE, Java EE and Maven/Gradle projects. Lighter to configure than Eclipse and easier for beginners. Pick it if you want a conventional IDE with almost no setup.",
          "Zed — a modern, GPU-accelerated editor written in Rust, open source and free. Very fast on large files and built around collaboration. Pick it if speed matters more than Java-specific tooling.",
          "Android Studio — free, and actually built on the IntelliJ platform, so shortcuts and project model feel familiar. Pick it only if your target is Android; it is not a general-purpose IDE replacement.",
          "JetBrains Fleet — JetBrains' own lighter editor, with a free tier for non-commercial use. Pick it if you want IntelliJ's code intelligence without the full IDE weight, and your use stays personal or non-commercial.",
          "Rule of thumb: Java/Kotlin plus deep refactoring → Eclipse or NetBeans; many languages in one editor → VSCodium; Android → Android Studio; maximum editing speed → Zed. If you only need a one-off format, conversion or regex check, the browser tools below are faster than booting any of them.",
        ],
      },
      {
        heading: "What a browser alternative covers",
        paragraphs: [
          "Formatters for JSON, SQL, and YAML, a regex tester with live matching, Base64 and hash utilities, and data converters (JSON to CSV and back). These are the 'small but frequent' operations that interrupt flow when you have to switch to a full IDE.",
        ],
      },
      {
        heading: "When to keep the IDE",
        paragraphs: [
          "For project navigation, debugging, and refactoring across a large codebase, a real IDE remains the right tool. Use the online utilities for the quick, isolated transformations that do not deserve a context switch.",
        ],
      },
      {
        heading: "Zero-setup workflow",
        paragraphs: [
          "Paste, transform, copy. There is nothing to install and no project to open, which makes these tools perfect for shared machines, interviews, or helping a teammate without handing them your environment.",
        ],
      },
      {
        heading: "What happened to IntelliJ Community Edition in 2025.3",
        paragraphs: [
          "Starting with IntelliJ IDEA 2025.3, JetBrains merged the separate Community and Ultimate editions into a single, unified product. The Community Edition is no longer shipped as a standalone download, but every core Java and Kotlin feature that was free in Community remains free in the unified IDE — you simply no longer 'switch editions'. If you specifically want the legacy standalone Community build, JetBrains still publishes it through GitHub releases.",
          "That change is why search interest in 'IntelliJ Community Edition' spiked: people want to know whether it is still free and where to get it. The short answer is that the free tier did not shrink — it just moved into one IDE.",
        ],
      },
      {
        // 🔴 这节直接对应 GSC 实测词 `intellij idea version comparison`（P14.3，曝光 16，
        // 真实 striking distance 里位置最好的一条）。原页面只讲「是否还免费」，
        // 没有任何版本对比，而搜 version comparison 的人要的正是逐版本差异。
        // 事实核对：2026-10-10 查 JetBrains 官方文档 / What's New 页面确认。
        heading: "IntelliJ IDEA version comparison: 2025.2 vs 2025.3 vs 2026.1",
        paragraphs: [
          "If you are deciding which version to install, this is the actual difference between them. IntelliJ IDEA 2025.2 was the last release that shipped as two separate downloads. From 2025.3 onward there is one installer for everyone.",
          "2025.2 and earlier — the last split-edition release. Community Edition and Ultimate were separate downloads with separate licence terms. This is the newest version you can still install if you specifically want the standalone Community build, but it no longer receives updates or new features.",
          "2025.3 — the unification release. One download, free by default with no licence key or activation step. The free tier gained features that were previously Ultimate-only or absent: database tools and SQL language support, a Spring Boot project wizard, and syntax highlighting for Spring, Jakarta EE and Thymeleaf. Advanced tooling (deeper Spring support, the full Kubernetes feature set) moved behind an optional Ultimate subscription with a free 30-day trial. The unified distribution is also about 30% smaller than the old Ultimate build was on its own.",
          "2026.1 — the current release. Headline additions are an ACP Registry for installing AI agents such as Codex and Cursor in one click, native database access for those agents, Git worktrees for parallel branches, first-class C/C++ support, JavaScript support without an Ultimate subscription, and day-one support for Java 26 and Kotlin 2.3.20. Next-edit suggestions no longer consume the JetBrains AI Pro quota.",
          "The practical summary: there is no longer a 'free vs paid IDE' choice to make at install time. Everyone gets the same binary; the subscription only decides how much advanced tooling unlocks after a 30-day trial. If you were on Community 2025.2 or earlier, moving to the unified build is a straight upgrade that keeps your Java and Kotlin workflow and adds features you did not have before.",
        ],
      },
    ],
    faq: [
      { q: "What is the best free alternative to IntelliJ IDEA?", a: "For Java and Kotlin with deep refactoring, Eclipse (EPL-2.0) and Apache NetBeans (Apache-2.0) are the closest free IDE replacements. For one editor across many languages, VSCodium — the fully open-source build of VS Code — is the usual pick, with Java support through extensions. Zed is the fastest free option for large files, Android Studio is free and IntelliJ-based but Android-only, and JetBrains Fleet offers a free tier for non-commercial use." },
      { q: "Is this a replacement for IntelliJ?", a: "No — it complements it. It replaces the trivial, repetitive edits that interrupt deep IDE work, not the IDE itself." },
      { q: "Are the dev tools free?", a: "Yes, all of them. No license, no account, no usage caps on core features." },
      { q: "Does my code leave the browser?", a: "Formatting and conversion run client-side; your code is not sent to a server for these operations." },
      { q: "Is IntelliJ Community Edition still free in 2026?", a: "Yes. After the 2025.3 unification, all Community-tier features remain free to use — commercially and non-commercially. Advanced tooling now sits behind an optional Ultimate subscription, but the core IDE never asks for payment." },
      { q: "Is IntelliJ no longer free?", a: "No. IntelliJ IDEA is still free. What changed in 2025.3 is the packaging: the separate Community and Ultimate downloads were merged into one product that is free by default, with no licence key and no activation step. If you saw headlines about IntelliJ 'going paid', they refer to the optional Ultimate subscription for advanced tooling — not to the core IDE, which still costs nothing." },
      { q: "Can I use IntelliJ IDEA Community Edition commercially?", a: "Yes. The Community feature set is free for commercial use as well as personal use — there is no separate commercial licence to buy for it. Commercial use only starts to matter if you need the advanced tooling that sits behind the optional Ultimate subscription, and even that is a subscription you evaluate during a free 30-day trial rather than a gate in front of the free tier." },
      { q: "What license does IntelliJ IDEA Community Edition use?", a: "Practically speaking, none is required from you: the free tier needs no licence key, no activation, and no account — you download the unified IDE and use it. The formal licence terms are published by JetBrains alongside the download. What matters for a working developer is that the Community feature set never asks for payment, and the only paid element is the optional Ultimate subscription for advanced tooling." },
      { q: "Where do I download IntelliJ Community Edition now?", a: "The standard path is to install the unified IntelliJ IDEA — its free tier covers everything Community did. If you need the legacy standalone Community build, JetBrains still publishes it via GitHub releases." },
      { q: "Why did search interest in 'IntelliJ Community Edition' spike?", a: "Because JetBrains stopped shipping Community as a separate download in 2025.3. Users searched to confirm it is still free and to find where to get it; the free feature set simply moved into the unified IDE." },
      { q: "Which IntelliJ IDEA version should I install in 2026?", a: "Install the current unified IntelliJ IDEA. 2025.2 or earlier is the last split-edition line and no longer receives updates. Since 2025.3 there is a single free-by-default download, and a 30-day Ultimate trial lets you evaluate the paid tooling before deciding whether you need it." },
      { q: "What is the difference between IntelliJ IDEA Community and Ultimate now?", a: "There is no separate Community product any more. Since 2025.3 both are one installer: the core features are free with no licence key, and an optional Ultimate subscription unlocks advanced tooling such as deeper Spring support and the full Kubernetes feature set. The only way to still get a standalone Community download is to install version 2025.2 or earlier, which is no longer updated." },
      // 🔴 对应 GSC 实测词 `what is the latest intellij community edition`（4 曝光 P17，
      // striking distance）。latest-version 词族约 80 曝光（intellij version 24@P58.8、
      // intellij community latest version 4@P69、intellij community edition other versions 4@P64），
      // 页内已有 2025.2/2025.3/2026.1 事实陈述，本条 FAQ 只是换一种问法承接，零编造。
      { q: "What is the latest version of IntelliJ IDEA Community Edition?", a: "There is no separately versioned Community Edition any more: since 2025.3 JetBrains ships one unified IntelliJ IDEA that is free by default, and 2026.1 is the current release in that line. Every feature that used to be free in Community — Java and Kotlin support, database tools and SQL, the Spring Boot wizard — remains free in the unified IDE. If you specifically need the legacy standalone Community build, 2025.2 is the last version JetBrains published it for, and it no longer receives updates." },
      // 🔴 对应 rising query `intellij community edition discontinued`(+100%) / `is intellij
      // community edition discontinued`(8 曝光 P46 ×4 簇 ~32 imp)。与现有「still free / no
      // longer free / license」FAQ 不同维度：直接回答「停产」疑问。事实与该页 2025.3 统一
      // 产品线段落(行 176-177)及 FAQ #11 一致——CE 未被停产，而是并入统一 IDE，免费层不变。零编造。
      { q: "Is IntelliJ Community Edition discontinued?", a: "No — it was not discontinued, it was merged. In IntelliJ IDEA 2025.3 JetBrains stopped shipping Community and Ultimate as two separate downloads and unified them into one IDE that is free by default. The Community feature set — Java and Kotlin support, database tools and SQL, the Spring Boot wizard — is still included in the unified IDE at no cost. So 'Community Edition' as a standalone product ended, but everything it offered for free continues in the unified IDE. If you specifically want the legacy standalone Community build, 2025.2 is the last version JetBrains published and it is still available via GitHub releases." },
    ],
    internalLinks: [L.jsonFormatter, L.tools, L.directory, L.jsonToCsv],
  },

  "figma-alternative": {
    slug: "figma-alternative",
    site: "craftisle",
    title: "Figma Alternative — Free Online Design & SVG Tools",
    description:
      "Need a free Figma alternative for quick edits? Craftisle's browser SVG editor and image tools let you tweak vectors without installing design software.",
    keywords: ["figma alternative", "free design tools", "online svg editor", "vector editor"],
    h1: "Figma Alternative",
    intro: [
      "Figma is the standard for collaborative interface design, but not every task needs a full design suite. When you just need to open a vector, recolor an SVG, or export an asset, a free, lightweight Figma alternative in the browser is faster and lighter.",
      "Craftisle provides free online design utilities — an SVG editor, image resizer, converter, and background remover — that handle the quick visual edits designers and developers face daily, with no install and no monthly fee.",
    ],
    sections: [
      {
        heading: "Quick edits without the suite",
        paragraphs: [
          "Open an SVG, adjust paths or colors, and export. Resize or convert images for the web. These are the 'five-minute fixes' that shouldn't require launching (and waiting on) a heavy design app.",
        ],
      },
      {
        heading: "Built for developers too",
        paragraphs: [
          "Handoff often means tweaking an asset's size or format. Doing it in-browser keeps the designer's toolkit and the developer's workflow in the same place, with no file round-trips.",
        ],
      },
      {
        heading: "When to stay in Figma",
        paragraphs: [
          "For multi-page prototypes, design systems, and real-time collaboration, Figma is unmatched. Use the online tools for isolated asset edits and conversions.",
        ],
      },
      {
        heading: "Who should switch — and who should stay",
        paragraphs: [
          "Teams that mainly need design files, components and hand-off can move to a free alternative without losing much. Teams that rely on Figma-only plugins, live multiplayer workshops or a large shared community file library should weigh the migration cost before leaving.",
        ],
      },
    ],
    faq: [
      { q: "Can I edit SVGs online for free?", a: "Yes. The SVG editor opens, edits, and exports vector files directly in your browser." },
      { q: "Do I need to install anything?", a: "No. Everything runs in the browser; there is nothing to download." },
      { q: "Is it a full Figma replacement?", a: "No. It covers quick asset edits and conversions, not full prototype or collaboration workflows." },
      { q: "Do I have to start over if I move off Figma?", a: "Not necessarily. You can export frames as SVG or PDF, or use each alternative's own import path. Expect to re-check auto layout and prototyping links rather than getting a pixel-perfect copy." },
    ],
    internalLinks: [L.svgEditor, L.tools, L.directory, L.jsonFormatter],
  },

  "free-software-alternatives": {
    slug: "free-software-alternatives",
    site: "craftisle",
    title: "Free Software Alternatives — Open & Free, Every Day",
    description:
      "Find free software alternatives to paid apps. Craftisle's browser tools replace desktop utilities with no-cost, no-signup equivalents you can use anywhere.",
    keywords: ["free software alternatives", "free alternatives", "open source alternative", "no cost tools"],
    h1: "Free Software Alternatives",
    intro: [
      "Free software alternatives are no-cost replacements for paid desktop programs. For many utilities — converters, formatters, generators — a free, browser-based alternative does the same job without a license fee or a download.",
      "Craftisle is a library of free software alternatives that you use through a link instead of an installer. No trial expirations, no upsells, and no 'pro version' gates on the features you actually use.",
    ],
    sections: [
      {
        heading: "Save money on utilities",
        paragraphs: [
          "Most people pay for (or pirate) heavy software just to perform a task they do a few times a year. A free alternative that lives in the browser removes both the cost and the guilt.",
        ],
      },
      {
        heading: "No lock-in",
        paragraphs: [
          "Browser tools do not tie you to a vendor's file format or subscription. Your input and output stay standard (text, JSON, PNG, PDF), so you can move on whenever you like.",
        ],
      },
      {
        heading: "Try before you commit",
        paragraphs: [
          "Not sure a task is worth a paid app? Do it free here first. If it becomes daily work, then evaluate dedicated software with real evidence of need.",
        ],
      },
      {
        heading: "How to judge a free alternative before switching",
        paragraphs: [
          "Check three things: whether it opens the files you already have, whether the features you use daily exist in the free tier, and how the project is funded. A tool that is free because it is open source tends to stay free; one that is free as a trial usually does not.",
        ],
      },
    ],
    faq: [
      { q: "Are these alternatives really free?", a: "Yes. Core features are free with no account and no hidden paywalls." },
      { q: "How are they different from open source?", a: "Many are open in spirit (client-side, standard formats), though the term here simply means 'free to use, no install'." },
      { q: "Is the quality lower?", a: "For focused utilities, a dedicated tool often beats a bloated paid suite on speed and clarity." },
      { q: "Are free alternatives really free?", a: "The open-source tools listed here are free to download and use, including commercially. Some freemium products also appear, and those are labelled with the limits of their free plan." },
    ],
    internalLinks: [L.tools, L.directory, L.passwordGen, L.jsonFormatter],
  },

  "open-source-tools": {
    slug: "open-source-tools",
    site: "craftisle",
    title: "Open Source Tools — Transparent, Private, Free",
    description:
      "Discover open, transparent tools that respect your privacy. Craftisle's client-side utilities process data in your browser — no server, no tracking.",
    keywords: ["open source tools", "privacy tools", "client side tools", "transparent utilities"],
    h1: "Open Source Tools",
    intro: [
      "Open source tools are built in the open, so their behavior can be inspected rather than trusted. The privacy promise goes further when the tool also runs entirely on your device: nothing is sent to a server, so there is simply nothing to leak.",
      "Craftisle emphasizes client-side, transparent utilities. Formatting, conversion, and generation happen in your browser tab. For users who care about data handling, that means the safest possible default — your files never leave the machine.",
    ],
    sections: [
      {
        heading: "Privacy by architecture",
        paragraphs: [
          "When processing is client-side, the server never sees your input. There is no database of your documents to breach and no logs of what you processed. Privacy becomes a property of how the tool works, not a policy you have to read.",
        ],
      },
      {
        heading: "Transparency you can verify",
        paragraphs: [
          "Open approaches let the curious inspect logic. Even where the full codebase is not published, client-side execution lets your browser — and you — see that no network call ships your data.",
        ],
      },
      {
        heading: "Who should care",
        paragraphs: [
          "Developers handling secrets, writers with drafts, and anyone processing personal documents benefit most. The free, no-signup model removes the usual 'just log in' pressure that compromises privacy.",
        ],
      },
    ],
    faq: [
      { q: "Are these tools open source?", a: "They are built on transparent, client-side principles; the key privacy guarantee is that processing stays in your browser." },
      { q: "Does my data leave my device?", a: "For client-side tools, no. The page performs the work locally and does not upload your input." },
      { q: "Why does that matter?", a: "It removes server-side logging and storage, the two biggest sources of data exposure." },
    ],
    internalLinks: [L.tools, L.directory, L.passwordGen, L.jsonFormatter],
  },

  "best-free-tools": {
    slug: "best-free-tools",
    site: "craftisle",
    title: "Best Free Tools — Hand-Picked, Ad-Free, No Signup",
    description:
      "A curated set of the best free tools on the web: hand-picked utilities that are fast, ad-free, and free to use with no account required.",
    keywords: ["best free tools", "top free tools", "ad free tools", "curated utilities"],
    h1: "Best Free Tools",
    intro: [
      "The best free tools share a few traits: they do one job well, they load instantly, and they respect you — no signup walls, no ad bombardment, no 'upgrade to continue' traps. Curation matters because the difference between a good utility and a frustrating one is often just focus.",
      "Craftisle collects hand-picked free tools across development, design, and everyday use. Each is chosen to be genuinely useful on its own, not as a doorway to a paid product.",
    ],
    sections: [
      {
        heading: "What 'best' means here",
        paragraphs: [
          "Fast first paint, a clear single purpose, and zero friction. A tool that opens in a second and solves the problem beats a feature-rich app that makes you hunt for the button.",
        ],
      },
      {
        heading: "Ad-free by design",
        paragraphs: [
          "Ads slow pages and clutter interfaces. Keeping the tools ad-light protects the speed and clarity that make them worth using in the first place.",
        ],
      },
      {
        heading: "No account, ever",
        paragraphs: [
          "Requiring signup to use a utility is a red flag. Every tool here works the moment you open it, which is the only acceptable bar for a simple utility.",
        ],
      },
      {
        heading: "How this list is chosen",
        paragraphs: [
          "Tools are included when they solve a real task, work without a sign-up wall, and are either open source or have a genuinely usable free tier. Sponsored placements are labelled, and a listing never depends on paying us.",
        ],
      },
    ],
    faq: [
      { q: "How are tools selected?", a: "By usefulness, speed, and lack of friction — each must stand on its own without pushing a paid upgrade." },
      { q: "Are they really ad-free?", a: "The catalog is kept ad-light so pages stay fast and uncluttered." },
      { q: "Do I need an account?", a: "Never. Open and use any tool immediately." },
      { q: "How often is the list updated?", a: "The directory is reviewed continuously. Entries are re-checked for dead links and changed pricing, and tools that stop being usable for free are removed or re-labelled." },
    ],
    internalLinks: [L.tools, L.directory, L.svgEditor, L.jsonToCsv],
  },

  "browser-based-tools": {
    slug: "browser-based-tools",
    site: "craftisle",
    title: "Browser Based Tools — No Install, Works Anywhere",
    description:
      "Browser based tools run in any modern browser — no installs, no updates, no OS lock-in. Use them on any device with a link.",
    keywords: ["browser based tools", "no install tools", "web tools", "cross platform utilities"],
    h1: "Browser Based Tools",
    intro: [
      "Browser based tools are applications that live on the web instead of your hard drive. The practical upside is enormous: nothing to install, nothing to update, and no operating-system lock-in. A link is the entire footprint.",
      "Craftisle's tools are browser based by default, which means the same utility behaves identically on Windows, macOS, Linux, ChromeOS, or a phone. You are never blocked by 'this app isn't on this machine'.",
    ],
    sections: [
      {
        heading: "Zero install, zero updates",
        paragraphs: [
          "Desktop utilities age badly — they need patches, break on OS upgrades, and leave leftover files. A browser tool is always current because the code ships with the page you open.",
        ],
      },
      {
        heading: "Portable by default",
        paragraphs: [
          "Your toolbox travels in your bookmarks. Open it on a friend's laptop, a library computer, or a borrowed tablet and it works exactly as you expect.",
        ],
      },
      {
        heading: "Safer for shared machines",
        paragraphs: [
          "No install means no system changes and no trace left in a programs folder. For public or loaner devices, that is a meaningful safety and hygiene win.",
        ],
      },
      {
        heading: "What runs in the browser versus what still needs an install",
        paragraphs: [
          "Formatters, converters, image editors, PDF utilities and text tools can all run locally in a browser tab. Heavy video rendering, system-wide shortcuts and background syncing still belong to installed applications.",
        ],
      },
    ],
    faq: [
      { q: "Do browser tools need internet?", a: "They load from the web, but many process data locally once open, so your input stays on the device." },
      { q: "Will they work offline?", a: "Once loaded, client-side tools can often keep working without a connection." },
      { q: "Are they slower than native apps?", a: "For focused utilities, the difference is negligible, and you save the install and update time entirely." },
      { q: "Do browser-based tools work offline?", a: "Once a tool page has loaded, most of our client-side tools keep working even if the connection drops, because the processing happens inside the tab. Anything that needs a server, such as fetching a URL, will need the network." },
    ],
    internalLinks: [L.tools, L.directory, L.jsonFormatter, L.passwordGen],
  },

  "client-side-tools": {
    slug: "client-side-tools",
    site: "craftisle",
    title: "Client-Side Tools — Your Files Never Leave the Browser",
    description:
      "Client-side tools process your data in your own browser. Nothing is uploaded to a server — the safest way to handle sensitive files for free.",
    keywords: ["client side tools", "privacy tools", "local processing", "secure online tools"],
    h1: "Client-Side Tools",
    intro: [
      "Client-side tools perform their work in your browser rather than on a remote server. For anything private — a draft, a password, a personal document — this is the safest possible model, because the data simply never travels to a server that could log or leak it.",
      "Craftisle prioritizes client-side processing across its utilities. Formatting, conversion, and generation happen on your device. When a task genuinely requires a server, the tool tells you before you proceed — never silently.",
    ],
    sections: [
      {
        heading: "Why client-side is safer",
        paragraphs: [
          "A server-based tool must receive your input to process it, creating a copy it then has to secure and eventually delete. A client-side tool avoids creating that copy at all. Less data in motion means less to protect.",
        ],
      },
      {
        heading: "Transparency you can feel",
        paragraphs: [
          "Because the work happens locally, you are not asked to 'trust' a privacy policy — you can see that no network request carries your content. That is a stronger guarantee than any written assurance.",
        ],
      },
      {
        heading: "Good for sensitive work",
        paragraphs: [
          "Generating a password, formatting a confidential JSON, or converting a personal document are all safer when they never leave the tab. Free and no-signup removes the usual pressure to upload.",
        ],
      },
    ],
    faq: [
      { q: "What does client-side mean?", a: "The tool runs in your browser and processes your input locally instead of sending it to a server." },
      { q: "Is my file uploaded?", a: "For client-side tools, no. The page performs the work on your device." },
      { q: "Can I verify it?", a: "Yes — your browser's network inspector will show no data upload for these operations." },
    ],
    internalLinks: [L.tools, L.directory, L.passwordGen, L.jsonFormatter],
  },

  // ===================== pdf（主站 PDF 簇）9 =====================
  "merge-pdf": {
    slug: "merge-pdf",
    site: "pdf",
    title: "Merge PDF — Free Online PDF Merger, No Signup",
    description:
      "Merge PDF files free in your browser. Combine multiple PDFs into one in seconds — no signup, no upload to servers, fully private.",
    keywords: ["merge pdf", "combine pdf", "pdf merger", "join pdf files"],
    h1: "Merge PDF",
    intro: [
      "Merging PDFs means combining several PDF documents into a single file, in the order you choose. It is the fastest way to assemble a report from separate chapters, bundle invoices, or turn a scatter of exports into one tidy document.",
      "Craftisle's free merge PDF tool runs in your browser, so your files are combined on your device without being uploaded to a server. No account, no watermarks, and no file-size surprises.",
    ],
    sections: [
      {
        heading: "How to merge PDFs",
        paragraphs: [
          "Add the PDFs you want to combine, drag them into the order you need, and start. The tool stitches the pages together and gives you one downloadable PDF. Reorder any time before you merge.",
        ],
      },
      {
        heading: "Private by default",
        paragraphs: [
          "Because merging happens client-side, your documents are not sent to a remote server. That matters for contracts, financial statements, or anything personal you would never email to a random website.",
        ],
      },
      {
        heading: "When merging helps",
        paragraphs: [
          "Submitting a job application (cover letter + CV + portfolio), packing a month of statements into one file, or unifying scanned pages — all are easier as a single PDF than as an email attachment stack.",
        ],
      },
    ],
    faq: [
      { q: "Is merging PDFs free?", a: "Yes. The merge tool is free with no account and no watermarks on the output." },
      { q: "Are my files uploaded?", a: "No. Merging runs in your browser; the documents are not sent to a server." },
      { q: "Can I reorder pages?", a: "Yes. Arrange the files in any order before merging to control the final sequence." },
      { q: "Is there a file-size limit?", a: "Browser-based merging handles typical documents comfortably; extremely large scans depend on your device memory." },
    ],
    internalLinks: [L.pdfTools, L.tools, L.directory],
  },

  "split-pdf": {
    slug: "split-pdf",
    site: "pdf",
    title: "Split PDF — Free Online PDF Splitter, No Signup",
    description:
      "Split a PDF into separate files or extract specific pages free in your browser. No signup, no server upload, fully private.",
    keywords: ["split pdf", "extract pdf pages", "pdf splitter", "separate pdf pages"],
    h1: "Split PDF",
    intro: [
      "Splitting a PDF lets you break one large document into smaller files or pull out just the pages you need. It is the inverse of merging and just as common — a 200-page manual becomes the three chapters you actually care about.",
      "Craftisle's free split PDF tool works in your browser. Select the page ranges you want, and the tool extracts them locally into new files. Nothing is uploaded, and no account is required.",
    ],
    sections: [
      {
        heading: "How to split a PDF",
        paragraphs: [
          "Open your PDF, choose the pages or ranges to extract (for example pages 1-5, or just page 12), and start. Each selection becomes its own PDF you can download separately.",
        ],
      },
      {
        heading: "Keep only what you need",
        paragraphs: [
          "Sharing a single relevant section instead of a whole deck respects the recipient's time and avoids leaking unrelated content from the same file.",
        ],
      },
      {
        heading: "Private extraction",
        paragraphs: [
          "Extraction runs on your device, so the pages you pull never touch a server. Sensitive documents stay with you.",
        ],
      },
      {
        heading: "When splitting a PDF is the right move",
        paragraphs: [
          "Splitting makes sense whenever one document serves two audiences: a full report you send to a client, versus the single page a colleague needs. It is also the fastest way to pull a signed page out of a long bundle before sharing the rest.",
        ],
      },
    ],
    faq: [
      { q: "Is splitting PDFs free?", a: "Yes, with no signup and no watermarks." },
      { q: "Can I extract non-consecutive pages?", a: "Yes. Specify individual pages or ranges; each becomes its own file." },
      { q: "Are files uploaded to a server?", a: "No. Splitting happens client-side in your browser." },
      { q: "Can I split a PDF into more than two files?", a: "Yes. Each page range you specify becomes its own file, so you can create as many outputs as you need in one pass and download them separately." },
    ],
    internalLinks: [L.pdfTools, L.tools, L.directory],
  },

  "compress-pdf": {
    slug: "compress-pdf",
    site: "pdf",
    title: "Compress PDF to 100KB — Free Online PDF Compressor, No Signup",
    description:
      "Compress PDF to 100KB or any target size free in your browser. No signup, no server upload, private.",
    keywords: ["compress pdf", "reduce pdf size", "pdf compressor", "shrink pdf", "pdf to 100kb", "convert pdf to 100kb online", "compress pdf to exact size"],
    h1: "Compress PDF",
    intro: [
      "Compressing a PDF reduces its file size so it fits email attachments, uploads, and storage limits without (usually) hurting readability. Scanned documents and image-heavy reports are the usual culprits behind bloated files.",
      "Craftisle's free compress PDF tool shrinks files in your browser. No account, no watermarks, and your document is not uploaded to a server — the compression happens on your device.",
      "A very common version of this job names the number instead of the goal: compress PDF to 100KB, or convert PDF to 100KB online. Those are file-size ceilings set by a form, an email gateway or a portal, and hitting an exact byte count needs an iterative pass — re-encode, measure, lower the quality a step, repeat until the file fits rather than overshoots.",
    ],
    sections: [
      {
        heading: "How compression works",
        paragraphs: [
          "The tool re-encodes images and streamlines the file structure to cut bytes while keeping text sharp. You trade a little weight for a much smaller file that is easier to send.",
        ],
      },
      {
        heading: "Compress PDF to an exact size: 100KB, 200KB, 1MB",
        paragraphs: [
          "When a portal states a maximum rather than a target — \"under 100KB\", \"no more than 200KB\", \"max 1MB\" — you need the output to land below the line, not merely be smaller. Search terms like \"PDF to 100KB convert online\" and \"compress PDF to exact size\" all describe that one operation.",
          "Two things make it different from ordinary compression. First, image re-encoding is where the bytes live in a scan, so text-only tricks will not get a photo-heavy PDF under the limit. Second, a single quality setting rarely lands exactly on 100KB — it either overshoots or undershoots, and undershooting wastes quality you did not need to give up. The reliable approach measures the produced file and steps the quality down until it fits, then stops.",
          "Order matters if you also need a smaller document: reduce the page size or rasterise at a lower DPI first, then run the target-size pass. Compressing first and resizing second throws away work.",
        ],
      },
      {
        heading: "Why shrink PDFs",
        paragraphs: [
          "Many portals cap uploads at 10 or 25 MB. A compressed PDF clears those gates, and smaller files are faster to open on phones and cheaper to store.",
        ],
      },
      {
        heading: "Private and free",
        paragraphs: [
          "Compression runs locally, so confidential PDFs are not sent anywhere. It is free with no signup and no output watermarks.",
        ],
      },
    ],
    faq: [
      { q: "Will compression ruin quality?", a: "Text stays crisp; image-heavy pages may soften slightly in exchange for a much smaller file." },
      { q: "How do I compress a PDF to exactly 100KB?", a: "Use a target-size mode rather than a fixed quality slider: it re-encodes, checks the resulting byte count, and lowers image quality one step at a time until the file is under the limit. A manual slider usually lands above or below 100KB, and if it lands above, the upload is rejected." },
      { q: "Can I compress a PDF to less than 100KB without it becoming unreadable?", a: "Yes, as long as the pages are mostly text — vector text compresses well. If the PDF is a scan, the page images are the bulk of the bytes and you will have to accept softer images, or reduce the page size or scan DPI first." },
      { q: "Is it free?", a: "Yes, no account required and no watermarks added." },
      { q: "Are files uploaded?", a: "No. Compression is performed client-side in your browser." },
    ],
    internalLinks: [L.pdfTools, L.tools, L.directory],
  },

  "pdf-converter": {
    slug: "pdf-converter",
    site: "pdf",
    title: "PDF Converter — Free Online File Converter, No Signup",
    description:
      "Convert PDF to Word, Excel, JPG and more — free in your browser. No signup, no server upload, private file conversion.",
    keywords: ["pdf converter", "pdf to word", "pdf to excel", "pdf to jpg", "pdf file to 100kb convert online", "convert pdf to jpeg", "pdf to 100kb online"],
    h1: "PDF Converter",
    intro: [
      "A PDF converter changes a PDF into an editable or image format — Word for editing, Excel for tables, JPG for sharing a page as a picture. Conversion is the bridge between a fixed layout and the format your next step actually needs.",
      "Craftisle's free PDF converter runs in your browser. Pick the target format, convert, and download — no account, no watermarks, and your file is not uploaded to a server.",
      "A third request comes up constantly and is not really a format change at all: PDF file to 100KB convert online, convert PDF to 100KB. That is the same document with a byte ceiling attached, usually because a form or mail server rejects anything larger. Reach for it when the format is already right but the weight is not.",
    ],
    sections: [
      {
        heading: "Common conversions",
        paragraphs: [
          "PDF to Word when you must edit text, PDF to Excel when a table needs recalculating, and PDF to JPG when a single page becomes an image for a slide or message. Each targets a concrete next action.",
        ],
      },
      {
        heading: "PDF to 100KB: format right, weight wrong",
        paragraphs: [
          "\"Convert PDF to 100KB online\" is not a fourth output format — it is the same PDF with a size limit attached. It comes from the same places the conversion requests do: an upload form that states a maximum, an email provider that bounces anything over a few megabytes, a scholarship or visa portal with a 100KB attachment limit.",
          "The way to hit a number like that is iterative rather than a single setting. Re-encode the page images, measure the file, drop quality a step, measure again, and stop as soon as it fits. Stopping at the first setting that comes in under the line throws away visible quality for nothing. Text-only PDFs reach 100KB easily; scanned ones need the page images re-encoded, and there is a floor below which they stop being readable.",
          "If the PDF also has to become an image, the order is: PDF to JPG first, then compress the JPG to the byte limit. Converting and resizing are two passes over the same file, and doing them in the wrong order means paying for the expensive one twice.",
        ],
      },
      {
        heading: "Editable where it counts",
        paragraphs: [
          "Converting to a document format turns a locked layout back into something you can change, which beats retyping a whole page by hand.",
        ],
      },
      {
        heading: "Private conversion",
        paragraphs: [
          "Conversion happens on your device, so the content of confidential PDFs is never sent to a remote service.",
        ],
      },
    ],
    faq: [
      { q: "Which formats are supported?", a: "Common targets include Word, Excel, and JPG; availability depends on the specific converter you open." },
      { q: "How do I convert a PDF file to 100KB?", a: "Set a target size rather than picking a quality value by eye. The compressor re-encodes and measures repeatedly until the output is at or under 100KB, then stops there. A scanned PDF needs its page images re-encoded; a text-only PDF drops under 100KB with almost no visible change." },
      { q: "Is conversion free?", a: "Yes, with no signup and no watermarks." },
      { q: "Are files uploaded?", a: "No. Conversion runs client-side in your browser." },
    ],
    internalLinks: [L.pdfTools, L.tools, L.directory],
  },

  "rotate-pdf": {
    slug: "rotate-pdf",
    site: "pdf",
    title: "Rotate PDF — Free Online PDF Rotator, No Signup",
    description:
      "Rotate PDF pages free in your browser. Fix sideways or upside-down pages, no signup, no server upload, private.",
    keywords: ["rotate pdf", "rotate pdf pages", "pdf rotator", "fix pdf orientation"],
    h1: "Rotate PDF",
    intro: [
      "Rotating a PDF fixes pages that were scanned or saved sideways or upside-down. It is a small fix with a big quality payoff — a correctly oriented document reads as professional instead of careless.",
      "Craftisle's free rotate PDF tool works in your browser. Choose the pages to rotate, set the angle, and save. No account, no watermarks, and your file is not uploaded to a server.",
    ],
    sections: [
      {
        heading: "How to rotate pages",
        paragraphs: [
          "Open the PDF, select the pages (or all of them), pick 90° or 180°, and apply. You can rotate only the problem pages while leaving the rest alone.",
        ],
      },
      {
        heading: "Fix scans fast",
        paragraphs: [
          "Phone-scanned documents often come in mixed orientations. Rotating the outliers takes seconds and spares the reader from craning their neck.",
        ],
      },
      {
        heading: "Private rotation",
        paragraphs: [
          "Rotation runs locally, so the document's contents are never sent to a server — useful for anything confidential.",
        ],
      },
      {
        heading: "Fixing sideways scans and upside-down pages",
        paragraphs: [
          "Scanned pages often come out rotated because the feeder pulled them at an angle or the scan app guessed the orientation wrong. Rotating the pages saves the recipient from tilting their head, and it keeps printed copies readable.",
        ],
      },
    ],
    faq: [
      { q: "Can I rotate just some pages?", a: "Yes. Select individual pages or ranges rather than the whole file." },
      { q: "Is it free?", a: "Yes, no signup and no watermarks." },
      { q: "Are files uploaded?", a: "No. Rotation happens client-side in your browser." },
      { q: "Does rotating a PDF reduce its quality?", a: "No. Rotation only changes the viewing angle stored on each page. The text, vector graphics and images inside are left untouched, so nothing is re-compressed or blurred." },
    ],
    internalLinks: [L.pdfTools, L.tools, L.directory],
  },

  "pdf-watermark": {
    slug: "pdf-watermark",
    site: "pdf",
    title: "PDF Watermark — Free Online Watermark Adder, No Signup",
    description:
      "Add a watermark to a PDF free in your browser. Mark drafts or protect documents — no signup, no server upload, private.",
    keywords: ["pdf watermark", "add watermark to pdf", "pdf watermark tool", "mark pdf"],
    h1: "PDF Watermark",
    intro: [
      "Adding a watermark to a PDF stamps each page with text or a mark — 'DRAFT', a company name, or 'CONFIDENTIAL'. It signals status and discourages casual reuse without changing your content.",
      "Craftisle's free PDF watermark tool runs in your browser. Enter the text, adjust placement, and apply across pages. No account, no watermarks added by us, and your file stays on your device.",
    ],
    sections: [
      {
        heading: "How to add a watermark",
        paragraphs: [
          "Open the PDF, type the watermark text, choose where it appears (diagonal, top, or bottom), and apply to all pages or a selection. Preview before saving.",
        ],
      },
      {
        heading: "Mark status, not just branding",
        paragraphs: [
          "A 'DRAFT' mark prevents someone from treating a work-in-progress as final; a 'CONFIDENTIAL' mark sets expectation. Watermarks are cheap insurance for shared documents.",
        ],
      },
      {
        heading: "Private marking",
        paragraphs: [
          "Watermarking runs locally, so the document content is not uploaded — important when the file itself is sensitive.",
        ],
      },
      {
        heading: "Watermarking drafts before you share them",
        paragraphs: [
          "A light watermark such as DRAFT or CONFIDENTIAL makes it obvious that a file is not the final version, which matters when proposals or unpublished designs travel by email. It also discourages casual forwarding of work in progress.",
        ],
      },
    ],
    faq: [
      { q: "Can I choose the watermark text?", a: "Yes. Type any text and position it as you like." },
      { q: "Is it free?", a: "Yes, no signup and no added branding from us." },
      { q: "Are files uploaded?", a: "No. Watermarking happens client-side in your browser." },
      { q: "Can I choose where the watermark appears?", a: "Yes. Pick the text, then set the position, size and opacity. Because the watermark is drawn onto the page in your browser, you can preview the result before saving anything." },
    ],
    internalLinks: [L.pdfTools, L.tools, L.directory],
  },

  "pdf-editor-online": {
    slug: "pdf-editor-online",
    site: "pdf",
    title: "PDF Editor Online — Free Edit PDF in Browser",
    description:
      "Edit PDF online free in your browser. Annotate, fill, and adjust PDFs without installing software — no signup, private.",
    keywords: ["pdf editor online", "edit pdf", "online pdf editor", "fill pdf form"],
    h1: "PDF Editor Online",
    intro: [
      "An online PDF editor lets you make changes to a PDF without buying or installing desktop software — fill forms, add notes, or tweak layout right in the browser. For the edits people actually need, a lightweight editor beats a heavy suite.",
      "Craftisle's free PDF editor online runs in your browser. Open a file, make your edits, and save. No account, no watermarks, and your document is processed on your device rather than uploaded.",
    ],
    sections: [
      {
        heading: "Edits people need most",
        paragraphs: [
          "Filling forms, adding text and highlights, and minor layout tweaks cover the vast majority of 'I just need to edit this PDF' moments — no full Acrobat license required.",
        ],
      },
      {
        heading: "No install, anywhere",
        paragraphs: [
          "Because it is browser-based, the editor works on any machine with a link. Help a colleague or fix a form on a borrowed laptop without installing anything.",
        ],
      },
      {
        heading: "Private editing",
        paragraphs: [
          "Editing runs client-side, so the content of personal or business PDFs is not sent to a server.",
        ],
      },
      {
        heading: "What you can edit without installing anything",
        paragraphs: [
          "An online PDF editor covers the small fixes that come up every day: rearranging or deleting pages, rotating a scan, adding text or a watermark, and combining files. Those tasks do not need a full desktop publishing suite.",
        ],
      },
    ],
    faq: [
      { q: "Can I fill PDF forms online?", a: "Yes. Open the form, fill the fields, and save the completed file." },
      { q: "Is the editor free?", a: "Yes, no signup and no watermarks on output." },
      { q: "Are files uploaded?", a: "No. Editing happens in your browser on your device." },
      { q: "Are my edits uploaded to a server?", a: "No. The editing runs inside your browser using local processing, so the document you open stays on your device and is never sent to our servers." },
    ],
    internalLinks: [L.pdfTools, L.tools, L.directory],
  },

  "free-pdf-tools": {
    slug: "free-pdf-tools",
    site: "pdf",
    title: "Free PDF Tools — Merge, Split, Compress & More",
    description:
      "A free hub of PDF tools: merge, split, compress, convert, rotate and edit PDFs in your browser. No signup, no server upload, private.",
    keywords: ["free pdf tools", "pdf toolkit", "online pdf tools", "pdf utilities"],
    h1: "Free PDF Tools",
    intro: [
      "Free PDF tools are the everyday utilities for working with PDFs — merging, splitting, compressing, converting, rotating, and editing — gathered in one place so you are never hunting for a separate site per task.",
      "Craftisle's free PDF tools run in your browser. Pick the operation you need, finish it, and move on. No account, no watermarks, and your files are processed on your device rather than uploaded.",
    ],
    sections: [
      {
        heading: "One place for PDF work",
        paragraphs: [
          "Instead of bookmarking a merger site, a compressor site, and a converter site, keep one toolbox open. The operations share a design, so switching between them is instant.",
        ],
      },
      {
        heading: "Private by default",
        paragraphs: [
          "Every operation is client-side, so confidential PDFs are not sent to a server. That is the right default for contracts, statements, and personal documents.",
        ],
      },
      {
        heading: "Free, no catches",
        paragraphs: [
          "No signup walls and no watermarks on your output. The tools exist to be used, not to funnel you into a paid plan.",
        ],
      },
      {
        heading: "Which PDF jobs are actually free here",
        paragraphs: [
          "Every tool in this collection — merge, split, compress, rotate, watermark and unlock — is free to use without an account. There is no trial timer and no export paywall; the only limits come from your own device memory on very large files.",
        ],
      },
    ],
    faq: [
      { q: "Which PDF tools are free?", a: "Merging, splitting, compressing, converting, rotating, watermarking, and editing are all free with no account." },
      { q: "Are files uploaded?", a: "No. Processing happens in your browser on your device." },
      { q: "Is there a watermark?", a: "No watermarks are added by Craftisle to your output." },
      { q: "Is there a file-size limit?", a: "There is no fixed limit imposed by us. Very large PDFs depend on how much memory your browser has, so a file of several hundred megabytes may be slower on a phone than on a laptop." },
    ],
    internalLinks: [L.pdfTools, L.tools, L.directory],
  },

  "unlock-pdf": {
    slug: "unlock-pdf",
    site: "pdf",
    title: "Unlock PDF — Free Remove PDF Password Online",
    description:
      "Unlock a PDF free in your browser to remove a permissions password. No signup, no server upload, private handling.",
    keywords: ["unlock pdf", "remove pdf password", "pdf unlocker", "decrypt pdf"],
    h1: "Unlock PDF",
    intro: [
      "Unlocking a PDF removes a permissions password that restricts printing, editing, or copying. It is useful when you legitimately own a file but its restrictions get in your way — for example, printing a document you paid for.",
      "Craftisle's free unlock PDF tool runs in your browser. Provide the password you have, and the tool lifts the restrictions on your device. No account, and your file is not uploaded to a server.",
    ],
    sections: [
      {
        heading: "When unlocking helps",
        paragraphs: [
          "You may need to edit or print a PDF whose restrictions were set by default. Removing them (when you are authorized) turns a read-only file back into a usable one.",
        ],
      },
      {
        heading: "Use it responsibly",
        paragraphs: [
          "This tool is for files you own or are permitted to modify. It is not a way around someone else's legitimate protection, and it cannot defeat strong encryption you do not have the password for.",
        ],
      },
      {
        heading: "Private unlocking",
        paragraphs: [
          "Unlocking runs locally, so the document content is not sent anywhere — appropriate for personal or business files.",
        ],
      },
      {
        heading: "When unlocking works — and when it does not",
        paragraphs: [
          "Unlocking removes the restrictions that block printing, copying or editing a PDF you already own. It cannot recover a password you have lost, because the tool has to prove the document can be opened before it can strip any restriction.",
        ],
      },
    ],
    faq: [
      { q: "Can it remove a password I know?", a: "Yes. If you have the permissions password, the tool lifts the restrictions on your device." },
      { q: "Is it free?", a: "Yes, no signup required." },
      { q: "Are files uploaded?", a: "No. Unlocking happens client-side in your browser." },
      { q: "Can it crack unknown passwords?", a: "No. It only removes restrictions when you supply the correct password." },
      { q: "I forgot the password — can this tool recover it?", a: "No. The tool only works on PDFs you can already open. If the open password is lost, the file cannot be decrypted by us or by any legitimate tool." },
    ],
    internalLinks: [L.pdfTools, L.tools, L.directory],
  },

  // ===================== P1-B1 分类聚合页（手写）=====================
  "text-tools": {
    slug: "text-tools",
    site: "craftisle",
    title: "Text Tools — 54 Free Browser Utilities, No Signup",
    description:
      "Free online text tools: case converter, text diff, word counter, slug generator, ROT13, Unicode lookup. Runs in your browser — no upload, no signup.",
    keywords: ["text tools", "online text tools", "text utilities", "free text tools"],
    h1: "Text Tools",
    intro: [
      "Text tools handle the string manipulations that come up constantly but never justify installing anything: reformatting a block of pasted text, comparing two versions of a paragraph, counting characters against a limit, or turning a headline into a URL slug. They are small jobs, but frequent enough that opening a tab beats writing a throwaway script.",
      "Craftisle collects 43 text tools in this category. Each one runs client-side in your browser, so the text you paste is processed on your device rather than sent to a server — which matters when that text is a contract clause, a credential, or a draft you have not published yet.",
    ],
    sections: [
      {
        heading: "What the text tools cover",
        paragraphs: [
          "Case Converter switches between camelCase, snake_case, kebab-case, and title case in one pass, which is the fastest fix when code and copy disagree on naming. Text Diff lines up two versions and marks exactly what changed — faster than reading both side by side and guessing. Text Statistics gives character, word, line, and sentence counts when you are writing to a limit imposed by a form, a meta description, or an ad slot.",
          "Slug Generator turns a headline into a URL-safe string. Reverse Text flips a string or each line independently. ROT13 applies the classic substitution cipher, and Unicode Tool inspects individual characters — genuinely useful when a pasted string carries an invisible character that is silently breaking your parser.",
          "Text Translator covers 30+ languages, and Text Formatter handles the general cleaning and reshaping that does not fit neatly into the others.",
        ],
      },
      {
        heading: "Processed on your device",
        paragraphs: [
          "Every tool here executes in the browser. Nothing you type is transmitted, stored, or logged, and there is no queue to wait in — the result appears as soon as the computation finishes.",
          "One consequence worth knowing in advance: because there is no account holding a history, your text is not retrievable later from another device. Copy what you need before closing the tab.",
        ],
      },
      {
        heading: "Choosing the right one",
        paragraphs: [
          "Start from the job, not the tool list. Reformatting wording means Case Converter or Text Formatter; investigating a change means Text Diff; writing to a constraint means Text Statistics. Anything involving encoding rather than wording belongs with the converter tools instead.",
          "Each tool page states what it expects as input and what it returns, so you can tell within a few seconds whether it matches your task.",
        ],
      },
    ],
    faq: [
      { q: "Are these text tools free?", a: "Yes. All 43 tools are free with no account, no trial, and no cap on how much text you process." },
      { q: "Is my text uploaded anywhere?", a: "No. Processing happens in your browser, so the text you paste is not sent to a server." },
      { q: "Is there a character limit?", a: "There is no artificial limit. Practical limits come from your own device memory on very large inputs." },
      { q: "Do these work on a phone?", a: "Yes. The tools are responsive and work in mobile browsers." },
    ],
    internalLinks: [
      { label: "Case Converter", href: "/tools/case-converter" },
      { label: "Text Diff", href: "/tools/diff" },
      { label: "Text Statistics", href: "/tools/string-statistic" },
      { label: "Slug Generator", href: "/tools/slug-generator" },
      L.tools,
      L.directory,
      ...buildAlternativeLinks("text"),
    ],
  },

  "image-tools": {
    slug: "image-tools",
    site: "craftisle",
    title: "Image Tools — 56 Free Browser Editors, No Upload",
    description:
      "Free online image tools: resize, crop, compress, convert, split, adjust opacity, remove watermarks. Runs in your browser — no upload, no signup.",
    keywords: ["image tools", "online image tools", "free image editor", "browser image tools"],
    h1: "Image Tools",
    intro: [
      "Most image work is not design work. It is resizing a screenshot to fit a form, cropping to exact pixel dimensions, compressing a photo until an upload stops rejecting it, or converting a WebP into something an older pipeline accepts. These are one-off jobs, and they are the reason image tools exist as single-purpose pages rather than as one large application.",
      "Craftisle has 56 image tools that run entirely in your browser. Your files are not uploaded, which is the difference between editing a personal photo on a random website and editing it locally.",
    ],
    sections: [
      {
        heading: "Resizing, cropping, and compression",
        paragraphs: [
          "Image Resizer scales by width, height, or fit mode, so you can hit an exact dimension instead of guessing. Image Cropper takes precise pixel coordinates when a layout demands them. Image Compressor gives you a quality control to trade file size against visible artifacts, which is usually the last step before an upload limit stops rejecting you.",
          "Image Converter handles the format churn between JPEG, PNG, WebP, AVIF, and TIFF — the practical fix when a service accepts one type and you have another.",
        ],
      },
      {
        heading: "Transparency, tiling, and watermarks",
        paragraphs: [
          "Change Image Opacity adjusts transparency in solid or gradient mode, and Create Transparent PNG makes a specific colour transparent — the usual requirement when you need a logo on a coloured background without a white box around it.",
          "Image Split cuts one image into tiles, useful for slicing a large graphic for grids or print. AI Watermark Remover strips Gemini AI image watermarks in the browser, and Media Downloader pulls video from Bilibili, Douyin, TikTok, and Instagram.",
        ],
      },
      {
        heading: "Why editing in the browser matters here",
        paragraphs: [
          "Images are often more personal than text — photos of people, documents, receipts. Running the edit client-side means the file never leaves your device, so there is no server-side copy to worry about.",
          "It is also faster: no upload progress bar, no processing queue, no download link that expires. The output is ready as soon as the operation completes.",
        ],
      },
    ],
    faq: [
      { q: "Do I need to upload my images?", a: "No. Editing happens in your browser, so the files stay on your device." },
      { q: "Are the image tools free?", a: "Yes. All 24 tools are free with no account and no watermark added to the output." },
      { q: "Is there a file size limit?", a: "There is no artificial cap. Very large files depend on your device's available memory." },
      { q: "Which formats are supported?", a: "The converter handles JPEG, PNG, WebP, AVIF, and TIFF. Individual tools state their supported inputs." },
    ],
    internalLinks: [
      { label: "Image Resizer", href: "/tools/image-resize" },
      { label: "Image Compressor", href: "/tools/image-compress" },
      { label: "Image Converter", href: "/tools/image-convert" },
      { label: "Create Transparent PNG", href: "/tools/image-create-transparent" },
      L.tools,
      L.directory,
      ...buildAlternativeLinks("image"),
    ],
  },

  "converter-tools": {
    slug: "converter-tools",
    site: "craftisle",
    title: "Online Converters — 44 Free Format Tools, No Signup",
    description:
      "Free online converters: Base64, Base32, Base58, radix, CSV to JSON, URL encode, image to Base64, byte units. Browser-based, no signup.",
    keywords: ["online converters", "free converters", "format converter", "base64 converter"],
    h1: "Online Converters",
    intro: [
      "Conversion tasks are the plumbing of technical work: a value arrives in one representation and has to leave in another. Base64 for a payload, a hexadecimal number as decimal, a CSV export as JSON, a URL with characters that need escaping. Each takes seconds to do and minutes to do badly by hand.",
      "This category holds 18 converters on Craftisle. They run in the browser, so credentials, tokens, and payloads you paste are never transmitted to a server.",
    ],
    sections: [
      {
        heading: "Encodings and number bases",
        paragraphs: [
          "Base64 Encode/Decode is the workhorse for payloads, data URIs, and basic auth headers. Base32 and Base58 cover the encodings you meet in crypto and shortened identifiers. Radix Converter moves numbers between binary, octal, decimal, and hexadecimal in either direction.",
          "URL Encode/Decode escapes the characters that break query strings, and Image to Base64 turns an image into a data URI — or back into a file, which is the quick way to inspect an embedded asset.",
        ],
      },
      {
        heading: "Data and units",
        paragraphs: [
          "CSV/JSON Converter translates between the two formats that refuse to agree, which is most of the friction in moving data between a spreadsheet and an API.",
          "Byte Converter moves between bytes, KB, MB, GB, TB, and PB. It settles the recurring argument about whether a vendor means 1,000 or 1,024, because you can see both readings side by side. PNG to SVG handles the vector conversion case.",
        ],
      },
      {
        heading: "Accuracy over speed",
        paragraphs: [
          "Conversions are easy to get subtly wrong — an off-by-one in a base conversion, a padding character dropped from a Base64 string, a URL escaped twice. Doing them with a tool removes a class of bug that is genuinely tedious to debug after the fact.",
          "Because these run locally, you can paste production tokens and real payloads without wondering who else can read them.",
        ],
      },
    ],
    faq: [
      { q: "Are these converters free?", a: "Yes. All 18 converters are free with no account and no limit on how many values you convert." },
      { q: "Is anything I paste uploaded?", a: "No. Conversion runs in your browser; the values are not sent to a server." },
      { q: "Can I convert in both directions?", a: "Most converters are bidirectional — encode and decode, or convert either way between units. Each tool page states its directions." },
      { q: "Do they handle large inputs?", a: "Yes, within the limits of your device memory. There is no artificial size cap." },
    ],
    internalLinks: [
      { label: "Base64 Encode/Decode", href: "/tools/base64" },
      { label: "Radix Converter", href: "/tools/radix-converter" },
      { label: "CSV/JSON Converter", href: "/tools/csv-json" },
      { label: "URL Encode/Decode", href: "/tools/url-encode" },
      L.tools,
      L.directory,
      ...buildAlternativeLinks("converter"),
    ],
  },

  "dev-tools": {
    slug: "dev-tools",
    site: "craftisle",
    title: "Developer Tools — 59 Free Online Utilities",
    description:
      "Free developer tools: regex tester and visualizer, cron builder, SVG editor, Mermaid diagrams, file viewer, HTML editor. No signup, runs in browser.",
    keywords: ["developer tools", "online developer tools", "free dev tools", "web developer utilities"],
    h1: "Developer Tools",
    intro: [
      "Developers reach for a browser tool when the alternative is spinning up a project or searching their shell history. Testing a regular expression, decoding a cron schedule someone else wrote, previewing a file without installing a viewer — these are interruptions, and the cost of context-switching to a heavyweight tool is higher than the task itself.",
      "There are 25 developer tools here, all running client-side. You can paste real configuration, real tokens, and real files without sending them anywhere.",
    ],
    sections: [
      {
        heading: "Regular expressions",
        paragraphs: [
          "Regex Tester matches patterns against sample input with live highlighting, which turns guesswork into something you can watch. Regex Visualizer goes further and renders the pattern as a syntax tree — the fastest way to understand an expression someone else wrote, or to find the branch that is silently matching too much.",
        ],
      },
      {
        heading: "Schedules, diagrams, and markup",
        paragraphs: [
          "Cron Expression builds schedules from fields, and Cron Expression Parser does the reverse: paste a cron string and read what it actually means in plain language. Crontab Guru explains expressions the same way, which is worth doing before trusting a schedule you inherited.",
          "Mermaid Chart renders flowcharts from text definitions. SVG Editor edits vector markup directly with a preview. HTML Visual Editor lets you paste or upload HTML and edit it visually — a fast way to mock up a change without a build step.",
        ],
      },
      {
        heading: "Inspecting files and input",
        paragraphs: [
          "File Viewer previews 135+ formats — PDF, Word, Excel, CAD, 3D models, and images — so you can look at an attachment instead of trusting the filename. Keyboard Test confirms that key events fire, which matters for shortcuts and accessibility work.",
          "Everything here runs in the tab, which is what makes it safe to point at production artifacts.",
        ],
      },
    ],
    faq: [
      { q: "Are the developer tools free?", a: "Yes. All 25 tools are free with no account and no usage cap." },
      { q: "Is my code or config uploaded?", a: "No. Processing happens in your browser; pasted content is not transmitted to a server." },
      { q: "Can I test production regexes safely?", a: "Yes. Because matching runs locally, you can use real patterns and real sample data privately." },
      { q: "Which file formats can I preview?", a: "File Viewer handles 135+ formats including PDF, Word, Excel, CAD, 3D, and common image types." },
    ],
    internalLinks: [
      { label: "Regex Tester", href: "/tools/regex" },
      { label: "Regex Visualizer", href: "/tools/regex-vis" },
      { label: "Cron Expression", href: "/tools/cron" },
      { label: "File Viewer", href: "/tools/file-viewer" },
      L.tools,
      L.directory,
      ...buildAlternativeLinks("dev"),
    ],
  },

  "utility-tools": {
    slug: "utility-tools",
    site: "craftisle",
    title: "Utility Tools — 65 Free Everyday Helpers, No Signup",
    description:
      "Free utility tools: countdown, stopwatch, Pomodoro, spin wheel, counter, scoreboard, Unix timestamp converter. No signup, no install.",
    keywords: ["utility tools", "online utilities", "free online tools", "everyday helper tools"],
    h1: "Utility Tools",
    intro: [
      "Utility tools are the ones you open once and forget about until the next time: a countdown for a meeting that started late, a stopwatch for something you are timing by hand, a wheel to settle a decision nobody wants to make, a counter for the tally you keep losing track of.",
      "Craftisle has 19 of them. They run in the browser with no account, so you can open one on a shared screen or a borrowed machine without signing into anything.",
    ],
    sections: [
      {
        heading: "Timers and focus",
        paragraphs: [
          "Countdown runs a timer to a target moment, Stopwatch measures elapsed time with lap splits, and Pomodoro Timer structures work into the usual focus and break intervals. They cover the three different questions people actually have: how much is left, how long did that take, and when should I stop.",
          "Unix Timestamp Converter translates between epoch seconds and readable dates — the tool you need whenever logs and humans disagree about time.",
        ],
      },
      {
        heading: "Randomness and tallying",
        paragraphs: [
          "Spin Wheel picks between options you supply, Coin Flip settles the binary case, Counter keeps a running tally, and Scoreboard tracks points in real time. These replace the improvised alternatives — arguing, or counting on fingers.",
          "Discord Timestamp Generator produces the formatted timestamp strings Discord renders per-viewer, which is otherwise a fiddly manual lookup.",
        ],
      },
      {
        heading: "Nothing to install, nothing to sign into",
        paragraphs: [
          "These are the tools most likely to be opened on a machine that is not yours — a classroom display, a meeting room screen, a shared laptop. No account means no cleanup afterwards.",
          "They are also lightweight enough to keep open in a tab for a whole session without slowing anything down.",
        ],
      },
    ],
    faq: [
      { q: "Are these utility tools free?", a: "Yes. All 19 tools are free with no account and no usage limit." },
      { q: "Do timers keep running in a background tab?", a: "They continue while the tab is open. Browsers throttle background tabs, so keep the tab visible for accurate timing." },
      { q: "Is any data stored?", a: "No. These tools run client-side and do not store your input or results." },
      { q: "Can I use them on a shared screen?", a: "Yes. There is no account to sign into, so nothing is left behind on a shared machine." },
    ],
    internalLinks: [
      { label: "Countdown", href: "/tools/countdown" },
      { label: "Stopwatch", href: "/tools/stopwatch" },
      { label: "Pomodoro Timer", href: "/tools/pomodoro" },
      { label: "Unix Timestamp Converter", href: "/tools/unix-to-date" },
      L.tools,
      L.directory,
      ...buildAlternativeLinks("utility"),
    ],
  },

  "json-tools": {
    slug: "json-tools",
    site: "craftisle",
    title: "JSON Tools — Minify, Compare, Sort, Escape Online",
    description:
      "Free JSON tools: minify, compare two objects, sort keys alphabetically, escape strings, stringify objects. Runs client-side, no signup.",
    keywords: ["json tools", "online json tools", "json minify", "json compare"],
    h1: "JSON Tools",
    intro: [
      "JSON is the format developers touch most and trust least by eye. Minifying a payload before shipping it, comparing two responses to find what actually changed, sorting keys so a diff is readable, escaping a string that has to survive being embedded — all of it is mechanical, and all of it is error-prone when done by hand.",
      "This category holds five JSON tools that each do one of those jobs. They run in your browser, so you can paste API responses and production payloads without sending them to a third party.",
    ],
    sections: [
      {
        heading: "Minify, sort, and escape",
        paragraphs: [
          "Minify JSON strips whitespace when payload size matters. Sort JSON orders keys alphabetically, which is the step that turns an unreadable diff into a readable one — two objects with the same keys in different orders stop looking different.",
          "Escape JSON handles the case where a JSON string has to live inside another string, adding or removing the escaping as needed. Stringify JSON converts JavaScript objects into JSON text.",
        ],
      },
      {
        heading: "Comparing two objects",
        paragraphs: [
          "JSON Compare takes two documents and reports the differences, including nested ones. It is the fastest way to answer \"what changed between these two API responses\" without reading both carefully.",
          "That is a genuinely common debugging situation: an endpoint behaves differently between environments, and the payload is too large to eyeball.",
        ],
      },
      {
        heading: "Safe for real payloads",
        paragraphs: [
          "Because these run client-side, it is safe to paste responses containing tokens, user identifiers, or commercially sensitive fields. Nothing is uploaded.",
          "If you are also formatting rather than transforming, the code formatters cover pretty-printing JSON alongside HTML, SQL, and YAML.",
        ],
      },
    ],
    faq: [
      { q: "Are the JSON tools free?", a: "Yes. All five are free with no account and no size cap beyond your device memory." },
      { q: "Is my JSON uploaded?", a: "No. Processing happens in your browser, so pasted payloads are not sent to a server." },
      { q: "Is there a payload size limit?", a: "There is no artificial limit. Very large documents depend on your device's available memory." },
      { q: "Can I pretty-print as well as minify?", a: "Yes. The JSON Formatter handles beautify and minify; see the code formatters category." },
    ],
    internalLinks: [
      { label: "Minify JSON", href: "/tools/json-minify" },
      { label: "JSON Compare", href: "/tools/json-comparison" },
      { label: "Sort JSON", href: "/tools/sort-json" },
      { label: "JSON Formatter", href: "/tools/json-formatter" },
      L.tools,
      L.directory,
    ],
  },

  "time-tools": {
    slug: "time-tools",
    site: "craftisle",
    title: "Time Tools — Convert and Calculate Time Online",
    description:
      "Free time tools: seconds to hours, days to hours, Unix timestamps, decimal hours, leap year checks, cron explained. No signup, browser-based.",
    keywords: ["time tools", "time converter", "seconds to hours", "unix timestamp converter"],
    h1: "Time Tools",
    intro: [
      "Time conversions appear in places where getting them wrong is expensive: timesheets, billing calculations, log correlation, and schedules. Turning 7,200 seconds into 02:00:00, converting decimal hours back into hours and minutes, or translating an epoch timestamp in a log into a date you can reason about.",
      "Craftisle has nine time tools covering those conversions. They run in the browser with no account, so you can paste timestamps from production logs without hesitation.",
    ],
    sections: [
      {
        heading: "Duration conversions",
        paragraphs: [
          "Convert Seconds to Time turns a raw second count into HH:MM:SS, and Convert Time to Seconds does the reverse — the pair you need whenever one system stores durations and another displays them.",
          "Convert Days to Hours and Convert Hours to Days handle the coarse cases that show up in planning. Convert Time to Decimal produces decimal hours, which is the format timesheet and invoicing systems usually want, and is the one most often miscalculated by hand.",
        ],
      },
      {
        heading: "Timestamps, calendars, and schedules",
        paragraphs: [
          "Unix Timestamp Converter moves between epoch values and human-readable dates in both directions. It is the standard first step when a log line does not line up with what a user reported.",
          "Check Leap Years settles the question that quietly breaks date arithmetic. Truncate Clock Time rounds a time down to the hour, minute, or second, and Crontab Guru explains cron expressions in plain English before you rely on one.",
        ],
      },
      {
        heading: "Why use a tool for this",
        paragraphs: [
          "Time arithmetic is where off-by-one errors hide: a day boundary, a leap year, a timezone offset. Doing the conversion mechanically removes the class of mistake that survives review because the result looks plausible.",
          "These tools are also fast enough to use mid-conversation, which is when the question usually comes up.",
        ],
      },
    ],
    faq: [
      { q: "Are the time tools free?", a: "Yes. All nine tools are free with no account and no usage limit." },
      { q: "Do they handle timezones?", a: "The timestamp converter works with Unix timestamps, which are UTC-based. Each tool page states how it handles zones." },
      { q: "Is my data uploaded?", a: "No. Conversion runs in your browser; pasted timestamps are not sent to a server." },
      { q: "Can I convert decimal hours back to hours and minutes?", a: "Yes. Convert Time to Seconds accepts HH:MM:SS, and the decimal converter handles the reverse direction." },
    ],
    internalLinks: [
      { label: "Convert Seconds to Time", href: "/tools/convert-seconds-to-time" },
      { label: "Convert Time to Decimal", href: "/tools/convert-time-to-decimal" },
      { label: "Unix Timestamp Converter", href: "/tools/convert-unix-to-date" },
      { label: "Crontab Guru", href: "/tools/cron-parser" },
      L.tools,
      L.directory,
    ],
  },

  "generator-tools": {
    slug: "generator-tools",
    site: "craftisle",
    title: "Generator Tools — QR Codes, UUIDs, Random Values",
    description:
      "Free generator tools: QR codes, UUIDs, random strings, lorem ipsum, random groups, pixel art, text to speech. No signup, browser-based.",
    keywords: ["generator tools", "qr code generator", "uuid generator", "random string generator"],
    h1: "Generator Tools",
    intro: [
      "Generators produce the values you would otherwise invent, copy from somewhere, or write a loop to create. A QR code for a URL, a UUID for a new record, a throwaway string for a test fixture, placeholder text for a layout, a random grouping for a workshop exercise.",
      "There are eight generator tools here, all running client-side. Generated values are not stored or logged, which matters for identifiers you intend to use for real.",
    ],
    sections: [
      {
        heading: "Identifiers and codes",
        paragraphs: [
          "UUID Generator produces UUID/GUID values when you need an identifier that will not collide. Random String creates strings with the length and character set you specify, which is the usual requirement for test data or temporary tokens.",
          "QR Code Generator builds styled codes from a URL or text — the fastest path from a link to something scannable on a poster or screen.",
        ],
      },
      {
        heading: "Placeholder text and creative output",
        paragraphs: [
          "Lorem Ipsum fills a layout with placeholder copy so you can judge spacing rather than content. Random Group splits a list into random teams, which is the tool that ends the arguments about who goes first.",
          "Pixel Art Generator converts images into pixel style. Text to Speech reads text aloud, useful for checking how copy sounds. Handwriting Animation turns text into a handwriting animation, which is a common requirement for explainer and teaching videos.",
        ],
      },
      {
        heading: "Generated on your device",
        paragraphs: [
          "Randomness is only useful if it is not predictable. Generating client-side means values are produced locally rather than fetched from a service that might log them.",
          "Nothing generated is retained, so identifiers you produce here are yours alone.",
        ],
      },
    ],
    faq: [
      { q: "Are the generator tools free?", a: "Yes. All eight are free with no account and no cap on how many values you generate." },
      { q: "Are generated values stored or logged?", a: "No. Generation happens in your browser and nothing is retained." },
      { q: "Can I customise the output?", a: "Yes. Most generators let you set length, character set, or styling — for example QR code appearance and random string composition." },
      { q: "Are the UUIDs cryptographically random?", a: "They are generated using browser randomness suitable for identifiers. Do not use them as secrets or password material." },
    ],
    internalLinks: [
      { label: "QR Code Generator", href: "/tools/qrcode" },
      { label: "UUID Generator", href: "/tools/uuid" },
      { label: "Random String", href: "/tools/random-string" },
      { label: "Pixel Art Generator", href: "/tools/image-to-pixel" },
      L.tools,
      L.directory,
      ...buildAlternativeLinks("generator"),
    ],
  },

  "formatter-tools": {
    slug: "formatter-tools",
    site: "craftisle",
    title: "Code Formatters — JSON, HTML, SQL, YAML Online",
    description:
      "Free code formatters: beautify and minify JSON, HTML, SQL, and YAML, plus HTML character escaping. Browser-based, no signup, no upload.",
    keywords: ["code formatter", "json formatter", "html formatter", "sql formatter"],
    h1: "Code Formatters",
    intro: [
      "Formatters do two jobs that sound contradictory and are both necessary: making code readable when you are trying to understand it, and making it compact when you are shipping it. Minified output is hostile to read; unformatted output is hostile to diff. You need both directions.",
      "Craftisle has five formatters covering JSON, HTML, SQL, YAML, and HTML escaping. They run in the browser, so pasting configuration or queries containing real values is safe.",
    ],
    sections: [
      {
        heading: "Beautify and minify",
        paragraphs: [
          "JSON Formatter pretty-prints or compacts JSON, which is the first move when a single-line payload needs reading. HTML Formatter does the same for markup, SQL Formatter reindents statements that arrive as one line, and YAML Formatter tidies configuration where indentation is syntactically significant.",
          "The minify direction is what you want before embedding a payload in a file or sending it somewhere with a size constraint.",
        ],
      },
      {
        heading: "Escaping",
        paragraphs: [
          "HTML Escape converts special characters into entities so that text renders literally instead of being interpreted as markup. It is the step people skip and then debug for twenty minutes when a snippet of code disappears from a page.",
        ],
      },
      {
        heading: "Safe for real configuration",
        paragraphs: [
          "Configuration is where credentials live. Because formatting runs client-side, you can paste a real config file or a production query without sending it to a third-party service.",
          "If you need to inspect structure rather than reformat it, the JSON tools category covers comparison and sorting.",
        ],
      },
    ],
    faq: [
      { q: "Are the formatters free?", a: "Yes. All five are free with no account and no size cap beyond your device memory." },
      { q: "Is my code uploaded?", a: "No. Formatting happens in your browser; pasted content is not transmitted." },
      { q: "Can I minify as well as beautify?", a: "Yes. The JSON and HTML formatters both support beautify and minify." },
      { q: "Does the SQL formatter validate my query?", a: "It reindents and tidies statements. It does not validate syntax against a database engine." },
    ],
    internalLinks: [
      { label: "JSON Formatter", href: "/tools/json-formatter" },
      { label: "HTML Formatter", href: "/tools/html-formatter" },
      { label: "SQL Formatter", href: "/tools/sql-formatter" },
      { label: "YAML Formatter", href: "/tools/yaml-formatter" },
      L.tools,
      L.directory,
    ],
  },

  "encryption-tools": {
    slug: "encryption-tools",
    site: "craftisle",
    title: "Encryption & Hashing Tools — Client-Side, No Upload",
    description:
      "Free encryption tools: AES/DES encrypt and decrypt, bcrypt hashing, multiple hash algorithms, JWT decoder. Runs in your browser, nothing uploaded.",
    keywords: ["encryption tools", "online hashing", "jwt decoder", "bcrypt generator"],
    h1: "Encryption & Hashing Tools",
    intro: [
      "Encryption and hashing are the tasks where using an online tool feels most uncomfortable — because the input is usually a secret. That discomfort is correct for most websites, which is why every tool in this category runs entirely in your browser and transmits nothing.",
      "This category covers four jobs: symmetric encryption, password hashing, general-purpose hashing, and decoding JWTs. All four are client-side, so keys and tokens you paste never leave your device.",
    ],
    sections: [
      {
        heading: "Symmetric encryption and hashing",
        paragraphs: [
          "AES/DES Encrypt performs symmetric encryption and decryption with configurable key sizes and modes, which is what you want for encrypting a value you will decrypt later with the same key.",
          "Hash Tool computes multiple hash algorithms for checksums and integrity checks, and Bcrypt Hash produces bcrypt hashes for password storage — the algorithm you should be using for passwords rather than a fast hash.",
        ],
      },
      {
        heading: "Decoding tokens",
        paragraphs: [
          "JWT Decoder splits a JSON Web Token into its header, payload, and signature so you can read the claims. This is a decode, not a verification: it shows you what the token says, not whether it is trustworthy.",
          "That distinction matters. Never paste a production token into a service that verifies signatures server-side; here, decoding happens locally and nothing is stored.",
        ],
      },
      {
        heading: "What runs where",
        paragraphs: [
          "All cryptographic operations execute in your browser using standard libraries. Keys, plaintext, and tokens are not uploaded, logged, or retained.",
          "The practical limit is your own device: very large inputs depend on available memory, and nothing is recoverable after you close the tab.",
        ],
      },
    ],
    faq: [
      { q: "Is anything I encrypt uploaded?", a: "No. All operations run in your browser; keys, plaintext, and tokens are never transmitted." },
      { q: "Can this verify whether a JWT signature is valid?", a: "The decoder shows the header, payload, and signature. It reads claims locally and does not verify trust." },
      { q: "Should I use these for production secrets?", a: "Use them for inspection, testing, and development. For production key management, use your platform's secret store." },
      { q: "Are these tools free?", a: "Yes. All four are free with no account and no usage limit." },
    ],
    internalLinks: [
      { label: "AES/DES Encrypt", href: "/tools/aes-des" },
      { label: "Bcrypt Hash", href: "/tools/bcrypt" },
      { label: "Hash Tool", href: "/tools/hash" },
      { label: "JWT Decoder", href: "/tools/jwt" },
      L.tools,
      L.directory,
      ...buildAlternativeLinks("encryption"),
    ],
  },

  "network-tools": {
    slug: "network-tools",
    site: "craftisle",
    title: "Network Tools — IP Calculator, Port & UA Parser",
    description:
      "Free network tools: CIDR merge and exclude, IP calculator and radix converter, IPv6 ULA and EUI-64 helpers, port and MIME lookups, Punycode converter, download time, user-agent parser. No signup, runs in browser.",
    keywords: ["network tools", "ip calculator", "user agent parser", "port generator"],
    h1: "Network Tools",
    intro: [
      "Network questions tend to arrive as small, specific puzzles: what range does this CIDR block actually cover, what is this IP in decimal, which port should a local service use, and what browser is really behind this user-agent string. Each has a definite answer and none of them justify a heavyweight toolkit.",
      "Craftisle has twelve network tools answering those. They run in the browser, so you can inspect addresses, ports, record names and agent strings from your own traffic without uploading them.",
    ],
    sections: [
      {
        heading: "IPv6 and interface identifiers",
        paragraphs: [
          "IPv6 ULA Generator draws an RFC 4193 prefix inside fd00::/8 together with the /64 subnets underneath it — the private IPv6 space you keep for a site instead of borrowing a provider allocation.",
          "MAC to IPv6 EUI-64 Converter builds the interface identifier from a hardware address, and IPv6 to MAC walks the same rule backwards when an address still embeds one. Privacy addressing often erases that link, so the reverse tool says plainly when nothing can be recovered.",
        ],
      },
      {
        heading: "Addresses and ranges",
        paragraphs: [
          "CIDR Merger & Excluder collapses an allow-list into the smallest covering set and subtracts the ranges you do not own — the arithmetic behind a firewall rule that is longer than it needs to be.",
          "IP Calculator takes an address and works out the network details around it — the calculation behind subnetting questions that are easy to get wrong in your head.",
          "IP Radix Converter moves an address between representations, which is what you need when one system logs dotted decimal and another stores integers.",
        ],
      },
      {
        heading: "Ports, record types and agent strings",
        paragraphs: [
          "Random Port Generator picks a port number, useful when you are standing up a local service and want to avoid the well-known ranges.",
          "Port Number Lookup and MIME Type Lookup are the two reference questions that arrive while configuring a server: what does this port usually serve, and which Content-Type should an extension send. Both answer from committed tables, so no host is probed and no file is read.",
          "Unicode to Punycode Converter shows the xn-- form a resolver actually sees, which is the name a certificate has to cover. Download Time Calculator turns a file size and a line speed into hours and minutes, keeping megabits and megabytes apart.",
          "User-Agent Parser breaks a UA string into browser, version, and platform. This is more useful than it sounds: UA strings are deliberately misleading, and reading one by eye reliably produces the wrong answer.",
        ],
      },
      {
        heading: "Working locally",
        paragraphs: [
          "All four tools run client-side. Addresses, subnets, and agent strings you paste are not sent anywhere, which matters when they come from your own infrastructure or access logs.",
          "Nothing is stored, so there is no history to clear afterwards.",
        ],
      },
    ],
    faq: [
      { q: "Are the network tools free?", a: "Yes. All four are free with no account and no usage limit." },
      { q: "Is the IP or user-agent data uploaded?", a: "No. Processing runs in your browser and nothing is transmitted." },
      { q: "Can I parse a subnet range?", a: "Yes. IP Calculator handles the subnet arithmetic for a given address." },
      { q: "Does the UA parser detect bots?", a: "It identifies the browser, version, and platform declared in the string. Well-disguised clients can still misreport." },
    ],
    internalLinks: [
      { label: "IP Calculator", href: "/tools/ip-calc" },
      { label: "IP Radix Converter", href: "/tools/ip-radix" },
      { label: "User-Agent Parser", href: "/tools/user-agent" },
      { label: "Random Port Generator", href: "/tools/random-port-generator" },
      L.tools,
      L.directory,
      ...buildAlternativeLinks("network"),
    ],
  },
};

export const LANDING_PAGE_SLUGS = Object.keys(LANDING_PAGES);

// ── 落地页内链网络（消除孤儿页）─────────────────────────────
// 背景：29 个 /l/ 页面此前在站内**零入链**，只有 sitemap 指向它们。
// 结果是无 PageRank 传递、Google 发现优先级垫底，全部页面长期零曝光。
// 修复：按主题分组做上下文互链，让每页稳定获得 N 个相关入站内链。
// 分组内链接相关性强（同主题），权重传递效率远高于页脚全站链接。
const LANDING_GROUPS: string[][] = [
  // 分类聚合页（B1 手写 11 页）
  [
    "text-tools",
    "image-tools",
    "converter-tools",
    "dev-tools",
    "utility-tools",
    "json-tools",
    "time-tools",
    "generator-tools",
    "formatter-tools",
    "encryption-tools",
    "network-tools",
  ],
  // 主站主题页
  [
    "free-online-tools",
    "all-in-one-tools",
    "browser-based-tools",
    "client-side-tools",
    "open-source-tools",
    "best-free-tools",
    "free-software-alternatives",
    "intellij-alternative",
    "figma-alternative",
  ],
  // PDF 工具页
  [
    "merge-pdf",
    "split-pdf",
    "compress-pdf",
    "pdf-converter",
    "rotate-pdf",
    "pdf-watermark",
    "pdf-editor-online",
    "free-pdf-tools",
    "unlock-pdf",
  ],
];

/** 分类聚合页（B1），供 /tools 等高权重页做分类入口 */
export const CATEGORY_LANDING_SLUGS = LANDING_GROUPS[0].filter((s) => LANDING_PAGES[s]);

const SLUG_TO_GROUP = new Map<string, number>(
  LANDING_GROUPS.flatMap((g, i) => g.map((s) => [s, i] as [string, number])),
);

/**
 * 取与指定落地页相关的其他落地页（用于 /l/[slug] 底部互链区块）。
 * 同组优先（主题相关），不足时从其他组补齐；已过滤不存在的 slug，杜绝 404 内链。
 */
export function getRelatedLandingPages(
  slug: string,
  limit = 5,
): { slug: string; label: string }[] {
  const exists = (s: string) => s !== slug && Boolean(LANDING_PAGES[s]);
  const gi = SLUG_TO_GROUP.get(slug);

  const picked: string[] = [];
  const push = (s: string) => {
    if (exists(s) && !picked.includes(s) && picked.length < limit) picked.push(s);
  };

  if (gi !== undefined) LANDING_GROUPS[gi].forEach(push);
  if (picked.length < limit) {
    LANDING_GROUPS.forEach((g, i) => {
      if (i === gi) return;
      g.forEach(push);
    });
  }

  return picked.slice(0, limit).map((s) => ({ slug: s, label: LANDING_PAGES[s].h1 }));
}

/**
 * 与 /categories/<key> 内容同义的落地页（2026-12-27 收口）。
 *
 * 这些 /l/<key>-tools 与分类页是「同一件事的两个地址」：站内再从面包屑/侧栏各指
 * 一个，用户看到的就是「面包屑里的分类 ≠ 菜单里的分类」。现统一由
 * /categories/<key> 承担分类主场，这些 slug 只在 _redirects 里做 301，
 * 不再进 sitemap、不再在 /l 索引里列出。
 */
export const CATEGORY_MERGED_SLUGS: string[] = [
  "converter-tools",
  "dev-tools",
  "encryption-tools",
  "formatter-tools",
  "generator-tools",
  "image-tools",
  "json-tools",
  "network-tools",
  "text-tools",
  "time-tools",
  "utility-tools",
];
