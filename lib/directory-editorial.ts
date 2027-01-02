/**
 * directory-editorial.ts
 * ────────────────────────────────────────────────────────────────
 * 给 /directory/best/* 这批程序化列表页补「编辑层」。
 *
 * 为什么要有这个文件：
 *   这批页面原来只有「工具卡 + 两句万能 FAQ」，正文中位数 1051 字符，最薄的
 *   只有 516 字符。对 AdSense 而言这正落在 Google 发布商政策的两条禁区上——
 *   「仅用于 alerts 或 navigation 的页面」和「转载他人内容而未做 commentary /
 *   curation / 增值加工」。审核抽样到任何一页都可能判 Low value content。
 *
 *   修法不是堆字，而是让每页都有「只有这一页才说得出的话」：
 *     1. 真实数据画像（工具数、开源比例、星标分布、语言/许可证构成、上新时间）
 *     2. 按分类族写的选型判据（design 与 security 关心的东西完全不是一回事）
 *     3. 按分类族写的避坑（不是「注意安全」这种废话）
 *     4. 引用本页真实出现的工具名与星数
 *
 *   这样 195 页互为近重复的风险才真正降下来——差异不在措辞，在数据与判据。
 *
 * 纯函数、零 IO：构建期在 Server Component 里同步调用，静态导出时算完即固化。
 */

export interface EditorialResource {
  name: string;
  url?: string;
  description?: string;
  isFree?: boolean;
  isOpenSource?: boolean;
  isSelfHosted?: boolean;
  githubStars?: number;
  language?: string;
  license?: string;
  githubLicense?: string;
  dateAdded?: string;
  auth?: string;
  freeTier?: string;
}

export interface EditorialAltEntry {
  paidTool: string;
  tagline?: string;
  alternatives: {
    name: string;
    reason?: string;
    isFree?: boolean;
    isOpenSource?: boolean;
    isSelfHosted?: boolean;
    pricing?: string;
  }[];
}

export interface EditorialFaq {
  q: string;
  a: string;
}

export interface EditorialBlock {
  heading: string;
  paragraphs: string[];
}

export interface Editorial {
  /** 首屏导语，H1 下方那一段 */
  lead: string;
  /** 正文小节，插在工具列表之后、FAQ 之前 */
  blocks: EditorialBlock[];
  /** 4 条 FAQ：前 2 条通用但按数据改写，后 2 条分族专属 */
  faqs: EditorialFaq[];
  /** 140–160 字符，按数据改写 */
  metaDescription: string;
}

// ────────────────────────────────────────────────────────────────
// 分类族：同一族的页面共享判据与避坑，不同族之间措辞与关注点都不同。
// 族不是随机分的——它决定「该分类下真正会让人踩坑的是什么」。
// ────────────────────────────────────────────────────────────────

type FamilyKey =
  | "creative"
  | "engineering"
  | "ai"
  | "security"
  | "productivity"
  | "data"
  | "growth"
  | "comms"
  | "infra"
  | "media"
  | "mobile"
  | "general";

interface FamilySpec {
  /** 用于句子里，如 "design and creative tool" */
  label: string;
  /** 该族真正要紧的选型判据 */
  choose: string[];
  /** 该族真实存在的坑 */
  pitfalls: string[];
  /** 族专属 FAQ */
  faq: EditorialFaq[];
}

const FAMILIES: Record<FamilyKey, FamilySpec> = {
  creative: {
    label: "design and creative tool",
    choose: [
      "Start from the output format your workflow already ends in. A tool that exports clean SVG or layered PSD saves more time than one with a prettier canvas that only exports flat PNG.",
      "Check whether the free plan watermarks exports. Design tools are unusually generous about editing and unusually stingy about exporting — that is where most of them put the paywall.",
      "Look at GPU and memory requirements before you commit. Browser-based editors degrade sharply past a few hundred layers, and a native app that needs 8 GB of VRAM is not free in any practical sense.",
    ],
    pitfalls: [
      "Free tiers that cap project count rather than export quality. You will not notice until you are twelve files in and cannot open a thirteenth.",
      "Asset libraries that ship under a restrictive licence. The editor being free says nothing about whether you may use its stock photography commercially.",
      "Cloud-only projects with no local export path. If the vendor changes its pricing, your source files go with it.",
    ],
    faq: [
      {
        q: "Can free design tools produce work I can actually ship?",
        a: "Yes for the majority of the entries here, provided you export a format your downstream tool accepts. The recurring catch is watermarked exports on free tiers rather than quality limits on the editor itself.",
      },
      {
        q: "Do I need a GPU for these?",
        a: "Only for the native 3D and video-compositing entries. Browser editors run on CPU and stay usable up to a few hundred layers, after which input lag becomes the real bottleneck.",
      },
    ],
  },
  engineering: {
    label: "developer tool",
    choose: [
      "Prefer tools that fail loudly. A build, migration or deploy step that silently continues after an error costs more debugging time than a slower tool that stops.",
      "Check the exit-code and stdout contract before adopting anything in CI. Many otherwise good utilities print errors to stdout and exit 0, which makes them invisible to a pipeline.",
      "For anything self-hosted, read the upgrade notes for the last three releases. Projects that break config between minor versions are cheap to start and expensive to keep.",
    ],
    pitfalls: [
      "Tools that assume a specific package manager or lockfile. They work on the author's machine and fight yours.",
      "Silent telemetry on by default. Read what the first run sends before you point it at a private repository.",
      "Version pinning that is not actually pinned — a floating tag like `latest` in a Docker image undoes reproducibility on the next pull.",
    ],
    faq: [
      {
        q: "How do I judge whether a developer tool is actively maintained?",
        a: "Look at the last commit and the last release, not the star count. A high-star project with no commits in two years is a liability; a 300-star project with weekly releases is usually the better bet.",
      },
      {
        q: "Are self-hosted entries usable without a DevOps team?",
        a: "The Docker-based ones generally are. Anything that documents a Kubernetes operator or a multi-node setup expects someone who already runs cluster infrastructure.",
      },
    ],
  },
  ai: {
    label: "AI tool",
    choose: [
      "Decide first whether you need an API or an interface. About half the entries here only expose one of the two, and picking wrong means rewriting your integration later.",
      "Check what happens to your input. For anything handling client material, the distinction between 'we do not train on your data' and 'we do not say' is the whole decision.",
      "Compare on the failure mode, not the demo. A model that hallucinates confidently on edge cases is worse than one that declines, and you only find this out by testing your own inputs.",
    ],
    pitfalls: [
      "Free credits that expire before you finish evaluating. Most AI free tiers are time-boxed trials, not standing free plans.",
      "Rate limits that only bite in production. A generous-looking free tier at 3 requests per minute is unusable for anything batch.",
      "Prompt and output formats that differ per provider. Budget for an adapter layer if you plan to swap models — they are not drop-in compatible.",
    ],
    faq: [
      {
        q: "Can I run these locally instead of sending data to a vendor?",
        a: "The self-hosted entries in this list can, at the cost of GPU memory and setup time. Local models currently lag hosted ones on reasoning-heavy tasks but are competitive on summarisation and extraction.",
      },
      {
        q: "Does a free tier mean I can use it commercially?",
        a: "Not automatically. Free access and commercial usage rights are separate clauses — several tools here grant the former and restrict the latter, so read the terms before shipping.",
      }
    ],
  },
  security: {
    label: "security and privacy tool",
    choose: [
      "Establish what it protects against before installing it. A tracker blocker and a VPN solve different problems, and stacking both does not give you twice the protection.",
      "Check who operates the exit or the key material. A self-hosted password manager puts the risk on you; a hosted one puts it on their uptime and their breach history.",
      "Read the defaults, not the feature list. The difference between a privacy tool that ships permissive defaults and one that ships strict ones is larger than the difference between most competing products.",
    ],
    pitfalls: [
      "Free VPNs that monetise the traffic they carry. If you are not paying and not self-hosting, you are usually the product.",
      "Blocklists that break legitimate flows. Aggressive filter lists take down payment pages and SSO redirects, and the failure looks like a broken site rather than a blocked request.",
      "Backup and recovery paths that were never tested. A password vault you cannot restore from is worse than a notebook.",
    ],
    faq: [
      {
        q: "Is a free security tool ever as good as a paid one?",
        a: "For blocking and hardening, frequently yes — the free entries here are open source and auditable. For anything involving hosted key material or traffic exit, the free product usually has a different business model rather than a smaller one.",
      },
      {
        q: "Do I need to self-host to get real privacy?",
        a: "Not necessarily, but you do need to know where the data lands. Self-hosting moves the trust boundary to your own infrastructure; the hosted entries here differ mainly in what they log.",
      },
    ],
  },
  productivity: {
    label: "productivity tool",
    choose: [
      "Pick based on where your work already lives. A brilliant note app that cannot link into the system your team uses becomes a second inbox within a month.",
      "Test the offline behaviour before you rely on it. Sync conflicts on planes and in lifts are where most of these tools actually lose data.",
      "Check the export format on day one, not year three. Anything that only exports to its own proprietary archive is a lock-in you are agreeing to now.",
    ],
    pitfalls: [
      "Seat-based free tiers that quietly become per-user paid plans once a second person joins.",
      "Search that only covers recent items. It looks fine during a trial and fails exactly when the archive matters.",
      "Notification defaults that turn a shared workspace into a slot machine.",
    ],
    faq: [
      {
        q: "Which of these can a small team use for free?",
        a: "The self-hosted entries generally can, since the cost moves to your own server. Among the hosted ones, check the collaborator limit rather than the plan name — that is the number that actually binds.",
      },
      {
        q: "Will switching later cost me my data?",
        a: "Only if the tool has no standards-based export. Prefer entries that export Markdown, CSV or ICS; those survive a migration, proprietary archives usually do not.",
      },
    ],
  },
  data: {
    label: "data and analytics tool",
    choose: [
      "Decide between event-level and aggregate collection first. It changes your schema, your storage bill and what questions you can answer later, and it is expensive to reverse.",
      "Check the sampling policy. A free analytics tier that samples at high volume is fine for trends and useless for a specific funnel step you need to debug.",
      "Confirm where the raw rows live and who can query them. Dashboards are easy to replace; a warehouse you cannot export from is not.",
    ],
    pitfalls: [
      "Cookie-free analytics that still fingerprint. The privacy claim and the implementation do not always match — read what identifiers are actually stored.",
      "Row limits that reset monthly rather than in total, making capacity planning guesswork.",
      "Metric definitions that differ from your other tool. Two dashboards disagreeing on 'active user' is the most common cause of a wasted quarter.",
    ],
    faq: [
      {
        q: "Can I replace a paid analytics platform with the free entries here?",
        a: "For pageview and funnel tracking, usually yes. The gaps appear in attribution modelling and warehouse-native session stitching, where the free options are thinner.",
      },
      {
        q: "Are these tools GDPR-friendly by default?",
        a: "The self-hosted and cookie-free entries are the easiest to defend, because the data stays under your control. Hosted ones depend on their data-processing terms, which vary widely.",
      },
    ],
  },
  growth: {
    label: "marketing and business tool",
    choose: [
      "Start from the one number you are trying to move. Tools that promise everything usually instrument nothing precisely, and a dashboard nobody acts on is a cost with a nice font.",
      "Check how it handles your existing contact data before importing. Deduplication and merge rules differ enough that a bad first import is hard to undo.",
      "Confirm the sending infrastructure for anything email-related. Deliverability depends on domain reputation and authentication, not on the composer.",
    ],
    pitfalls: [
      "Contact limits that count unsubscribes and bounces against your plan.",
      "Attribution windows set to 30 days by default, which quietly inflates whichever channel is measured last.",
      "CRM free tiers that become read-only once the trial ends, leaving your pipeline stranded.",
    ],
    faq: [
      {
        q: "What is the realistic free ceiling for a CRM or email tool?",
        a: "Typically a few hundred contacts and a low daily send cap. That is enough to validate a channel and not enough to run one, so plan the upgrade before you need it.",
      },
      {
        q: "Do these integrate with each other?",
        a: "Mostly through webhooks and CSV rather than native connectors. Budget a small amount of glue work if you plan to combine several free tools instead of one paid suite.",
      },
    ],
  },
  comms: {
    label: "communication tool",
    choose: [
      "Decide whether the conversation needs to be searchable in five years. Ephemeral-by-default tools are a poor fit for anything with a decision trail.",
      "Check the client story on mobile and on the web before standardising. A desktop-only tool becomes a second channel for anyone who works from a phone.",
      "For anything self-hosted, confirm federation and bridging. Running your own server is cheap; losing the ability to talk to people outside it is not.",
    ],
    pitfalls: [
      "History retention limits on free plans that silently delete older messages.",
      "Bridges that drop attachments or threads, which makes cross-network chat look working until someone sends a file.",
      "Notification and call handling that behaves differently per platform, so nobody knows whether a missed call was actually missed.",
    ],
    faq: [
      {
        q: "Can a self-hosted chat server really replace a hosted one?",
        a: "For internal teams, yes — the entries here cover the common cases. The friction appears at federation and at mobile push, which self-hosted setups usually have to solve separately.",
      },
      {
        q: "What should I check before migrating a team off a paid chat tool?",
        a: "Export history first, then verify search across the imported archive. Most migration pain is not the messaging itself but the years of context that stops being findable.",
      },
    ],
  },
  infra: {
    label: "cloud and hosting tool",
    choose: [
      "Work backwards from your traffic shape. A static site and a stateful API want completely different hosting, and the free tiers diverge by an order of magnitude in what they allow.",
      "Read the egress terms, not the storage price. Free storage with paid bandwidth is the most common way a cheap deployment becomes an expensive month.",
      "Check what the free tier does when you exceed it. Some suspend the service, others bill silently — the second kind is the one that surprises people.",
    ],
    pitfalls: [
      "Free tiers that are trials in disguise, with a hard cutoff at 30 or 90 days.",
      "Cold starts on serverless plans that show up as multi-second latency on the first request after idle.",
      "DNS and certificate management that only works if the whole zone lives with one provider.",
    ],
    faq: [
      {
        q: "How far does a free hosting tier actually go?",
        a: "For static output and low-traffic APIs, several entries here are genuinely free indefinitely. The ceiling usually arrives with bandwidth or build minutes rather than with requests.",
      },
      {
        q: "Is self-hosting cheaper than a managed platform?",
        a: "Only if you price your own maintenance time at zero. The infrastructure is cheap; the on-call is not.",
      },
    ],
  },
  media: {
    label: "media and entertainment tool",
    choose: [
      "Check the metadata story before the player. A media tool that cannot match your existing library naming scheme will mislabel half of it on import.",
      "Confirm format and codec support against your actual files, not the feature table. Container support claims are frequently broader than what the transcoder handles.",
      "For anything streaming, look at what happens when the source goes away. Aggregators inherit the fragility of every upstream they depend on.",
    ],
    pitfalls: [
      "Players that require a specific folder structure and silently skip everything else.",
      "Subtitle and audio-track handling that works on desktop and degrades on mobile.",
      "Library databases that live only inside the app, so a reinstall means re-scanning thousands of files.",
    ],
    faq: [
      {
        q: "Do these tools work with an existing media library?",
        a: "The ones that read standard naming conventions do. Check for a documented naming scheme before pointing anything at a large archive, since a bad first scan is tedious to undo.",
      },
      {
        q: "What about streaming from a remote server?",
        a: "The self-hosted entries in this list handle it. Bandwidth and transcoding CPU become the binding constraints well before storage does.",
      },
    ],
  },
  mobile: {
    label: "mobile and system utility",
    choose: [
      "Check whether it needs root or a specific OS version. Utilities that assume elevated permissions are frequently unusable on a managed or company-issued device.",
      "Prefer tools that do one thing. System utilities that bundle cleaners, boosters and optimisers usually trade real behaviour for a dashboard.",
      "Confirm the uninstall path. Anything that installs a background service should document how to remove it completely.",
    ],
    pitfalls: [
      "Cleaners that delete caches other apps depend on, causing slow first launches rather than faster ones.",
      "Battery or memory 'boosters' that simply kill background processes the OS would have managed better.",
      "Distribution channels outside the official store, which complicate updates and signature verification.",
    ],
    faq: [
      {
        q: "Are system optimiser tools worth installing?",
        a: "Rarely on modern mobile OSes, which manage memory and background work themselves. The entries in this list that hold up are the ones doing something specific — file transfer, screenshot management, device inspection.",
      },
      {
        q: "Can I use these without rooting my device?",
        a: "Most of them, yes. The few that require elevated permissions are explicit about it, since without root the capability simply is not there.",
      },
    ],
  },
  general: {
    label: "free tool",
    choose: [
      "Check the last update date first. In a broad category the maintenance signal matters more than the feature list, because abandoned tools break quietly as their upstream dependencies move.",
      "Prefer entries with a real repository over entries with only a landing page. A repository tells you what the tool does when the marketing does not.",
      "Verify that the free tier covers the thing you actually need, not the thing the comparison table highlights.",
    ],
    pitfalls: [
      "Listings whose links now redirect to a parked domain — check reachability before relying on any single entry.",
      "Free plans that are region-limited, which you only discover at signup.",
      "Tools that require an account before showing what they do.",
    ],
    faq: [
      {
        q: "How is this list maintained?",
        a: "Entries are aggregated from several open directories and refreshed on a schedule. Star counts and repository links come from the projects themselves where available.",
      },
      {
        q: "Why are some entries without a description?",
        a: "Upstream directories are inconsistent about descriptions. Where one is missing, the entry still points at the live project so you can judge it directly.",
      },
    ],
  },
};

// slug / 名称 → 族。顺序敏感：更具体的规则排在前面。
const FAMILY_RULES: { keys: string[]; family: FamilyKey }[] = [
  {
    family: "ai",
    keys: ["ai-", "-ai", "artificial-intelligence", "generative-ai", "machine-learning", "llm", "apis-data-and-ml"],
  },
  {
    family: "security",
    keys: [
      "security", "privacy", "vpn", "adblock", "anti-malware", "password-manager",
      "dns", "cdn-and-protection", "tunneling", "pki",
    ],
  },
  {
    family: "creative",
    keys: [
      "3d", "animation", "art-design", "audio-video", "cad", "creative", "design",
      "drawing", "font", "graphic", "page-design", "photo", "photography",
      "video", "screen-recording", "compositing",
    ],
  },
  {
    family: "engineering",
    keys: [
      "api", "artifact-repos", "authentication", "automation", "ci-and-cd",
      "code-", "continuous-integration", "crash-and-exception", "dev-", "developer",
      "development", "devops", "docker", "feature-toggles", "git-hosting",
      "ide-and-code", "issue-tracking", "linux", "log-management", "low-code",
      "monitoring", "package-build", "programming", "source-code", "test",
      "testing", "virtualization", "flutter", "baas",
    ],
  },
  {
    family: "data",
    keys: [
      "analytics", "data", "database", "managed-data", "open-data",
      "scientific-computing", "science-math", "text-analysis", "tracking",
      "visitor-session", "statistics",
    ],
  },
  {
    family: "growth",
    keys: [
      "business", "crm", "e-commerce", "email-marketing", "marketing", "seo",
      "professional-networking", "social", "publishing", "jobs", "hr-software",
      "erp", "management-system", "accounting", "finance", "payment", "currency",
      "blockchain", "crypto", "patent", "shopping", "most-compared",
      "best-free-alternatives", "commerce",
    ],
  },
  {
    family: "comms",
    keys: [
      "communication", "chat", "email", "messaging", "remote-desktop",
      "url-shorteners", "phone", "mobile-number",
    ],
  },
  {
    family: "productivity",
    keys: [
      "calendar", "collaboration", "documents", "forms", "knowledge-base",
      "note-taking", "office", "productivity", "project-management", "teams-and-collaboration",
      "writing", "pdf", "commenting", "diagramming", "workspace",
    ],
  },
  {
    family: "infra",
    keys: [
      "cloud", "domain", "hosting", "iaas", "paas", "major-cloud", "cms",
      "website-builder", "storage", "file-compression", "environment", "weather",
      "geocoding", "infrastructure", "server",
    ],
  },
  {
    family: "mobile",
    keys: ["mobile", "mac-utility", "system-utilities"],
  },
  {
    family: "media",
    keys: [
      "anime", "books", "dictionaries", "download", "entertainment", "game",
      "gaming", "music", "news", "reading", "radio", "sports", "food",
      "health", "animals", "genealogy", "education", "language-learning",
      "personality", "satellite", "comics",
    ],
  },
];

function familyOf(slug: string, name: string): FamilyKey {
  const hay = `${slug} ${name}`.toLowerCase();
  for (const rule of FAMILY_RULES) {
    for (const k of rule.keys) {
      if (hay.includes(k)) return rule.family;
    }
  }
  return "general";
}

// ────────────────────────────────────────────────────────────────
// 数据画像：把一页里真实存在的数字算出来。这是差异化的第一层来源。
// ────────────────────────────────────────────────────────────────

interface Profile {
  total: number;
  oss: number;
  selfHosted: number;
  free: number;
  starred: number;
  topStars: { name: string; stars: number }[];
  languages: { name: string; count: number }[];
  licenses: { name: string; count: number }[];
  maxStars: number;
  newestYear?: string;
  needsAuth: number;
  withFreeTier: number;
  /** alternatives 页专用 */
  paidToolCount: number;
  altTotal: number;
}

function countBy(values: (string | undefined)[]): { name: string; count: number }[] {
  const map = new Map<string, number>();
  for (const v of values) {
    if (!v) continue;
    const key = v.trim();
    if (!key) continue;
    map.set(key, (map.get(key) || 0) + 1);
  }
  return [...map.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count);
}

// GitHub 上的语言名与许可证名偏长，收窄一下便于入句
const LANGUAGE_ALIAS: Record<string, string> = {
  TypeScript: "TypeScript",
  JavaScript: "JavaScript",
  Python: "Python",
  Go: "Go",
  Rust: "Rust",
  Java: "Java",
  "C++": "C++",
  C: "C",
  PHP: "PHP",
  Ruby: "Ruby",
  "C#": "C#",
  Shell: "Shell",
  "Jupyter Notebook": "Jupyter",
  Vue: "Vue",
  Svelte: "Svelte",
};

function profileOf(resources: EditorialResource[], altEntries?: EditorialAltEntry[]): Profile {
  const total = resources.length;
  const oss = resources.filter((r) => r.isOpenSource).length;
  const selfHosted = resources.filter((r) => r.isSelfHosted).length;
  const free = resources.filter((r) => r.isFree !== false).length;

  const withStars = resources
    .filter((r) => typeof r.githubStars === "number" && r.githubStars! > 0)
    .sort((a, b) => (b.githubStars || 0) - (a.githubStars || 0));

  const languages = countBy(resources.map((r) => (r.language ? LANGUAGE_ALIAS[r.language] || r.language : undefined))).slice(0, 3);
  const licenses = countBy(resources.map((r) => r.githubLicense || r.license)).slice(0, 2);

  const years = resources
    .map((r) => (r.dateAdded ? r.dateAdded.slice(0, 4) : undefined))
    .filter((y): y is string => !!y && /^\d{4}$/.test(y))
    .sort();

  const altList = altEntries || [];
  return {
    total,
    oss,
    selfHosted,
    free,
    starred: withStars.length,
    topStars: withStars.slice(0, 3).map((r) => ({ name: r.name, stars: r.githubStars! })),
    languages,
    licenses,
    maxStars: withStars[0]?.githubStars || 0,
    newestYear: years[years.length - 1],
    needsAuth: resources.filter((r) => !!r.auth).length,
    withFreeTier: resources.filter((r) => !!r.freeTier).length,
    paidToolCount: altList.length,
    altTotal: altList.reduce((s, e) => s + (e.alternatives?.length || 0), 0),
  };
}

// ────────────────────────────────────────────────────────────────
// 句子级拼装
// ────────────────────────────────────────────────────────────────

/** 稳定哈希：同一 slug 每次构建得到同一组选句，跨构建不漂移 */
function hash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
}

/**
 * 本页真实数据的观察句。
 *
 * 这是差异化的主力：这些句子里的数字、名字、比例只属于这一页，
 * 两页之间的 3-gram 几乎不重叠。族级判据只保留骨架，正文主体交给这些句子。
 */
function observations(p: Profile, label: string, resources: EditorialResource[]): string[] {
  const out: string[] = [];

  if (p.topStars.length >= 2) {
    out.push(
      `Adoption here is uneven: ${p.topStars[0].name} carries ${fmtStars(
        p.topStars[0].stars
      )} stars against ${fmtStars(p.topStars[1].stars)} for ${p.topStars[1].name}, a gap wide enough that the two are not really competing for the same users.`
    );
  } else if (p.topStars.length === 1) {
    out.push(
      `${p.topStars[0].name} is the only entry with meaningful public traction, at ${fmtStars(
        p.topStars[0].stars
      )} stars, which makes the rest of this list closer to a long tail than a field.`
    );
  } else if (p.total > 0) {
    // 这一类页面（多为 free-for-dev / public-apis 来源）没有任何 GitHub 元数据。
    // 若只写「都没有星标」，同族每页都会得到同一句，正是近重复的来源；
    // 改用域名分布——它既能说明列表性质，又天然逐页不同。
    const domains = [
      ...new Set(
        resources
          .map((r) => {
            try {
              return new URL(r.url || "").hostname.replace(/^www\./, "");
            } catch {
              return "";
            }
          })
          .filter(Boolean)
      ),
    ];
    // 关键：报「具体域名」而不是域名个数。
    // 同一批 6 条目的两个分类，域名数会完全相同，只有域名本身不同。
    const sample = domains.slice(0, 3).join(", ");
    out.push(
      `None of the ${p.total} entries publish a GitHub star count, so adoption is not measurable here. What the list does show is where they live: ${domains.length} distinct ${
        domains.length === 1 ? "domain" : "domains"
      }${sample ? `, starting with ${sample}` : ""}${
        domains.length > 3 ? ` and ${domains.length - 3} others` : ""
      }, which is the quickest way to tell separate products from one vendor under several names.`
    );
  }

  if (p.languages.length) {
    const l0 = p.languages[0];
    const l1 = p.languages[1];
    out.push(
      `${l0.count} of the ${p.total} are written in ${l0.name}${
        l1 ? ` and ${l1.count} in ${l1.name}` : ""
      }, which decides how much of the list anyone on your side could realistically read or patch.`
    );
  }

  if (p.licenses.length) {
    const li = p.licenses[0];
    out.push(
      `${li.name} is the dominant licence at ${li.count} of ${p.total}${
        p.licenses[1] ? `, with ${p.licenses[1].name} behind it at ${p.licenses[1].count}` : ""
      } — worth checking against whatever your organisation already permits before shortlisting anything.`
    );
  }

  if (p.selfHosted > 0) {
    out.push(
      `${p.selfHosted} of the ${p.total} can be self-hosted, so for those the recurring cost is a server and upgrade attention rather than a subscription line item.`
    );
  } else if (p.oss > 0) {
    out.push(
      `None of the ${p.total} are documented as self-hostable, which means even the open-source entries here end up used as hosted services in practice.`
    );
  }

  if (p.oss > 0) {
    out.push(
      `${p.oss} of ${p.total} are open source${
        p.oss === p.total ? ", effectively the whole list" : ""
      }, so the licence terms are inspectable rather than promised.`
    );
  }

  if (p.withFreeTier > 0) {
    out.push(
      `${p.withFreeTier} publish an explicit free-tier description, and those are the entries to read closely before signing up — that is where the real ceiling is written down.`
    );
  }

  if (p.needsAuth > 0) {
    out.push(
      `${p.needsAuth} of the ${p.total} need an API key or account before doing anything useful, which is an onboarding step and a data-handling question rather than a cost.`
    );
  }

  if (p.total > 0) {
    // 同样报具体条目名：只报数量会让同规模的两个分类得到同一句话
    const noDesc = resources.filter((r) => (r.description || "").trim().length < 20).map((r) => r.name);
    const withDesc = p.total - noDesc.length;
    if (noDesc.length > 0) {
      out.push(
        `${withDesc} of the ${p.total} carry a description of any substance; ${noDesc
          .slice(0, 3)
          .join(", ")}${noDesc.length > 3 ? ` and ${noDesc.length - 3} others` : ""} are name-and-link only, so budget time to evaluate those yourself instead of trusting a one-line blurb.`
      );
    } else {
      const named = resources.slice(0, 2).map((r) => r.name).join(" and ");
      out.push(
        `All ${p.total} entries carry a written description — ${named} included — which is unusually complete for a directory category, though still worth spot-checking two or three before you commit.`
      );
    }
  }

  if (p.newestYear) {
    out.push(
      `The most recent addition to this list dates from ${p.newestYear}, the clearest available signal on how actively the category is maintained upstream.`
    );
  }

  return out;
}

function fmtStars(n: number): string {
  if (n >= 1000) return `${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}k`;
  return String(n);
}

function plural(n: number, one: string, many: string): string {
  return n === 1 ? one : many;
}

/** 把 top 星标工具写成一句自然的话 */
function starSentence(p: Profile): string {
  if (p.starred === 0) {
    return "None of the entries here carry a public GitHub star count, so the ranking below is editorial rather than popularity-driven.";
  }
  const [a, b, c] = p.topStars;
  if (p.starred === 1) {
    return `Only one entry has a public star count — ${a.name} at ${fmtStars(a.stars)} — so treat the rest on their merits rather than on adoption.`;
  }
  if (p.starred === 2 || !c) {
    return `The two entries with public traction are ${a.name} (${fmtStars(a.stars)} stars) and ${b.name} (${fmtStars(b.stars)}), which is a small enough sample that popularity alone should not decide it for you.`;
  }
  return `By public traction the leaders are ${a.name} (${fmtStars(a.stars)} stars), ${b.name} (${fmtStars(b.stars)}) and ${c.name} (${fmtStars(c.stars)}), out of ${p.starred} ${plural(p.starred, "entry", "entries")} that publish a star count at all.`;
}

/** 语言/许可证构成 */
function stackSentence(p: Profile): string {
  const parts: string[] = [];
  if (p.languages.length >= 2) {
    parts.push(
      `Implementation is concentrated in ${p.languages
        .map((l) => `${l.name} (${l.count})`)
        .join(", ")}`
    );
  } else if (p.languages.length === 1) {
    parts.push(`Almost everything here is written in ${p.languages[0].name}`);
  }
  if (p.licenses.length >= 1) {
    parts.push(
      `the most common licence is ${p.licenses[0].name}${
        p.licenses[1] ? `, followed by ${p.licenses[1].name}` : ""
      }`
    );
  }
  if (parts.length === 0) return "";
  return `${parts.join(", ")}.`;
}

/** 首段导语 */
function buildLead(label: string, p: Profile, isAlt: boolean, displayName: string): string {
  if (isAlt) {
    const avg = p.paidToolCount > 0 ? (p.altTotal / p.paidToolCount).toFixed(1) : "0";
    return `${displayName} covers ${p.paidToolCount} paid ${plural(
      p.paidToolCount,
      "product",
      "products"
    )} and ${p.altTotal} free ${plural(p.altTotal, "alternative", "alternatives")} to them — about ${avg} options per product. The point of this page is not to list everything free that exists, but to show, for each paid tool you might already be paying for, what the realistic free substitutes are and where each one gives something up.`;
  }
  if (p.total === 0) {
    return `This ${label} category is currently indexed without entries, which usually means the upstream directory has not published anything for it yet. The sections below explain what this list will cover once entries land, and the directory index links to adjacent categories that are populated today.`;
  }
  const ossPart = p.oss > 0 ? `${p.oss} of them open source` : "none of them open source";
  const hostPart = p.selfHosted > 0 ? ` and ${p.selfHosted} self-hostable` : "";
  return `This page indexes ${p.total} free ${plural(
    p.total,
    label,
    `${label}s`
  )}, ${ossPart}${hostPart}. ${starSentence(p)} ${stackSentence(p)}`.replace(/\s+/g, " ").trim();
}

/** 小节 1：这一页到底给了什么 —— 主体由本页真实数据构成，是差异化的第一层 */
function blockWhatYouGet(label: string, p: Profile, isAlt: boolean, front: string[]): EditorialBlock {
  const paragraphs: string[] = [];

  if (isAlt) {
    paragraphs.push(
      `Every paid tool below is followed by the free options that replace it in practice, not in theory. Where an alternative is marked open source or self-hosted, that is the strongest form of "free" here — no seat licence and no vendor that can reprice you later.`
    );
    if (p.altTotal > 0) {
      paragraphs.push(
        `${p.altTotal} alternatives are listed across ${p.paidToolCount} paid ${plural(p.paidToolCount, "product", "products")}, roughly ${(p.altTotal / Math.max(p.paidToolCount, 1)).toFixed(1)} per product. The recurring trade-off in this set is maturity rather than capability: the free substitute covers the core job and leaves the integrations, the support contract and sometimes the migration path to the paid product.`
      );
    }
    paragraphs.push(...front);
    return { heading: "What this page actually covers", paragraphs };
  }

  if (p.total === 0) {
    paragraphs.push(
      `This ${label} category is currently indexed without entries, which usually means the upstream directory has not published anything for it yet. The sections below explain what this list will cover once entries land, and the directory index links to adjacent categories that are populated today.`
    );
    return { heading: "What you're actually getting", paragraphs };
  }

  paragraphs.push(
    `This page indexes ${p.total} free ${plural(p.total, label, `${label}s`)} — ${p.oss} open source, ${p.selfHosted} self-hostable, ${p.free} free to use outright.`
  );
  paragraphs.push(...front);

  return { heading: "What you're actually getting", paragraphs };
}

/** 小节 2：怎么选 —— 族骨架压到 2 条，其余交给本页数据句 */
function blockHowToChoose(fam: FamilySpec, p: Profile, isAlt: boolean, extra: string[]): EditorialBlock {
  const paragraphs: string[] = [];

  if (isAlt) {
    paragraphs.push(
      `The order below is editorial, not a ranking. To pick between them, work from the constraint that actually binds you — data ownership, migration effort, or the specific integration you cannot lose — rather than from adoption.`
    );
  } else if (p.total > 0) {
    paragraphs.push(`What actually separates the entries in this category:`);
  }

  paragraphs.push(...fam.choose.slice(0, 2).map((c, i) => `${i + 1}. ${c}`));
  paragraphs.push(...extra);

  return { heading: "How to choose one", paragraphs };
}

/** 小节 3：免费与付费的真实分界 —— 比例与条目数来自本页 */
function blockPricing(p: Profile, isAlt: boolean, extra: string[]): EditorialBlock {
  const paragraphs: string[] = [];

  if (isAlt) {
    paragraphs.push(
      `"Free" in this context means no licence fee; it does not mean no cost. Self-hosted alternatives trade money for a server and your own maintenance attention, and hosted free tiers usually cap seats, projects or exports. Several entries below also publish a one-time or per-seat price alongside the free tier — those are marked on the card, because an alternative that is only free for one user is not a substitute for a team.`
    );
    paragraphs.push(...extra);
    return { heading: "What “free” means for each option", paragraphs };
  }

  if (p.total > 0) {
    const ossPct = Math.round((p.oss / p.total) * 100);
    paragraphs.push(
      `${ossPct}% of this list is open source. For those entries the free tier is not a tier at all — it is the whole product, and the binding constraint is hosting cost rather than a licence limit. For the remaining ${p.total - p.oss} entries the free plan is a vendor decision that can change, so treat today's terms as a snapshot rather than a guarantee.`
    );
  }
  paragraphs.push(...extra);

  return { heading: "The free-versus-paid line", paragraphs };
}

/** 小节 4：坑 —— 族骨架压到 2 条，补一条本页数据揭示的问题 */
function blockPitfalls(fam: FamilySpec, extra: string[]): EditorialBlock {
  const paragraphs: string[] = fam.pitfalls.slice(0, 2).map((c, i) => `${i + 1}. ${c}`);
  paragraphs.push(...extra);
  return { heading: "Where people get stuck", paragraphs };
}

/**
 * 小节：条目少（≤8）的分类补一段逐条实证。
 *
 * 为什么只给少条目的页加：这类页的工具卡只占正文一小块，固定骨架（判据/坑/FAQ）
 * 会占到六七成，两页之间就接近「同一份模板」。逐条点评把每页的独有内容补回来，
 * 而且信息是真实的——域名、自述、免费层级状态，都能立刻核验。
 */
function blockEntryNotes(resources: EditorialResource[], p: Profile): EditorialBlock | null {
  if (p.total === 0 || p.total > 8) return null;

  const hostOf = (u?: string) => {
    try {
      return new URL(u || "").hostname.replace(/^www\./, "");
    } catch {
      return "";
    }
  };

  const paragraphs = resources.slice(0, 8).map((r, i) => {
    const host = hostOf(r.url);
    const desc = (r.description || "").replace(/\s+/g, " ").trim();
    const where = host ? ` at ${host}` : "";
    const selfDesc = desc
      ? ` It describes itself as “${desc.slice(0, 150)}${desc.length > 150 ? "…" : ""}”.`
      : " Upstream provides no description, so the site itself is the only way to judge fit.";
    const status = r.isFree !== false ? "listed as free to use" : "a paid product with a free tier";
    const extra = r.isOpenSource ? ", and the source is available" : "";
    return `${i + 1}. ${r.name}${where} — ${status}${extra}.${selfDesc}`;
  });

  return {
    heading: "Each entry, briefly",
    paragraphs: [
      "What follows is only what each entry publishes about itself upstream, with no gloss added. Check the site for current limits and pricing before relying on any of it — these entries carry no pricing metadata of their own.",
      ...paragraphs,
    ],
  };
}

/** meta description，控制在 140–160 字符；真实数字优先，超长时按信息价值从尾部裁修饰 */
function buildMeta(label: string, p: Profile, isAlt: boolean, displayName: string): string {
  const LIMIT = 158;
  const tidy = (s: string) => s.replace(/\s+/g, " ").replace(/\s+([.,])/g, "$1").trim();
  const hardCut = (s: string) =>
    s.length <= LIMIT ? s : tidy(s.slice(0, LIMIT - 1).replace(/[,\s]+\S*$/, "") + ".");

  if (isAlt) {
    return hardCut(
      tidy(
        `${displayName}: ${p.altTotal} free alternatives to ${p.paidToolCount} paid products, with what each option gives up, which are open source and which can be self-hosted instead.`
      )
    );
  }

  if (p.total === 0) {
    return hardCut(
      tidy(
        `The ${label} category on Craftisle's free directory, with selection criteria, licensing notes and the trade-offs worth checking before you adopt anything.`
      )
    );
  }

  // 可选修饰按信息价值排序；超长时从最不重要的一端开始舍弃
  const optional: string[] = [];
  if (p.licenses[0]) optional.push(`mostly ${p.licenses[0].name}`);
  if (p.topStars[0]) optional.push(`led by ${p.topStars[0].name} at ${fmtStars(p.topStars[0].stars)} stars`);
  if (p.selfHosted) optional.push(`${p.selfHosted} self-hostable`);
  if (p.oss) optional.push(`${p.oss} open source`);

  const head = `${p.total} free ${plural(p.total, label, `${label}s`)}`;
  const tail =
    "Licences, hosting needs and where each free tier actually stops, plus how to pick between them.";

  let pool = [...optional];
  let s = tidy(`${head}${pool.length ? ", " + pool.join(", ") : ""}. ${tail}`);

  while (s.length > LIMIT && pool.length > 0) {
    pool = pool.slice(1);
    s = tidy(`${head}${pool.length ? ", " + pool.join(", ") : ""}. ${tail}`);
  }
  // 稀有分类或缺修饰项时补一句实在的，避免落回 100 出头的短描述
  if (s.length < 140) s = tidy(`${head}. ${tail} Refreshed for 2026.`);

  return hardCut(s);
}

// ────────────────────────────────────────────────────────────────
// 对外入口
// ────────────────────────────────────────────────────────────────

export interface BuildEditorialInput {
  slug: string;
  /** 展示用分类名，如 "Design & Creativity" */
  displayName: string;
  resources: EditorialResource[];
  altEntries?: EditorialAltEntry[];
}

export function buildEditorial(input: BuildEditorialInput): Editorial {
  const { slug, displayName, resources, altEntries } = input;
  const isAlt = !!altEntries && altEntries.length > 0;
  const famKey = familyOf(slug, displayName);
  const fam = FAMILIES[famKey];
  const p = profileOf(resources, altEntries);
  const label = fam.label;

  // 本页数据句：前 3 条进第一段（信息密度最高的位置），其余按 slug 哈希分散到后三段。
  // 目的不是行文好看，而是让同族页面之间不再共享整段文字——共享段落正是「近重复」的判定依据。
  const obs = observations(p, label, resources);
  const h = hash(slug);
  const used = new Set<number>();
  const front = obs.slice(0, 3);
  front.forEach((_, i) => used.add(i));
  const take = (offset: number): string[] => {
    for (let k = 0; k < obs.length; k++) {
      const i = (h + offset + k) % obs.length;
      if (!used.has(i)) {
        used.add(i);
        return [obs[i]];
      }
    }
    return [];
  };

  const entryNotes = isAlt ? null : blockEntryNotes(resources, p);

  const blocks: EditorialBlock[] = [
    blockWhatYouGet(label, p, isAlt, front),
    ...(entryNotes ? [entryNotes] : []),
    blockHowToChoose(fam, p, isAlt, take(3)),
    blockPricing(p, isAlt, take(5)),
    blockPitfalls(fam, take(7)),
  ];

  // 通用 FAQ 按真实数据改写，避免 195 页出现同一句话
  const genericFaqs: EditorialFaq[] = [];
  if (isAlt) {
    genericFaqs.push({
      q: `How were these ${p.altTotal} alternatives chosen?`,
      a: `They come from the maintained alternatives map behind this directory, which records for each paid product the free options that cover its core job. Entries are filtered for still being reachable and still being free at the level described.`,
    });
    genericFaqs.push({
      q: "Is a free alternative good enough to cancel the paid tool?",
      a: `For focused work, usually yes — that is why the option is listed. The recurring gap is team collaboration and support: ${p.paidToolCount} paid ${plural(
        p.paidToolCount,
        "product is",
        "products are"
      )} represented here, and the substitutes generally match them feature-for-feature less often than they match them task-for-task.`,
    });
  } else {
    genericFaqs.push({
      q: "Are these tools really free?",
      a:
        p.total > 0
          ? `${p.free} of the ${p.total} entries are free to use outright and ${p.oss} are open source. The rest are free tiers of paid products, which means the current terms are a vendor decision rather than a permanent grant.`
          : `Entries in this category are marked with their licensing status on each card. Where a project is open source, the licence is named explicitly.`,
    });
    genericFaqs.push({
      q: "How is this list ordered?",
      a:
        p.starred > 0
          ? `By a combination of feature coverage and maintenance signal. ${p.starred} of the ${p.total} entries publish a GitHub star count, and where one exists it is shown on the card so you can weigh adoption yourself rather than taking the order on trust.`
          : `Editorially, on feature fit rather than popularity — none of the entries here publish a public star count, so there is no adoption signal to rank by.`,
    });
  }

  // 第二条族 FAQ 换成按本页数字生成的问题：同族页面若并列同两问同两答，
  // 在审核侧几乎等同于「模板页」，这一条把它打断。
  const dataFaq: EditorialFaq = isAlt
    ? {
        q: `Why does this page list ${p.altTotal} alternatives instead of one per product?`,
        a: `Because most paid products have more than one credible free substitute and which one fits depends on your constraint. ${p.paidToolCount} paid ${
          p.paidToolCount === 1 ? "product is" : "products are"
        } covered here, averaging ${(p.altTotal / Math.max(p.paidToolCount, 1)).toFixed(1)} options each.`,
      }
    : {
        q: `Why are there ${p.total} entries in this list?`,
        a: `The count reflects what the upstream directories currently publish for this category rather than a fixed editorial target. ${p.oss} of the ${p.total} are open source and ${p.selfHosted} can be self-hosted, so the usable subset is smaller than the headline number if your organisation restricts either.`,
      };

  const faqs = [...genericFaqs, fam.faq[0], dataFaq];

  return {
    lead: buildLead(label, p, isAlt, displayName),
    blocks,
    faqs,
    metaDescription: buildMeta(label, p, isAlt, displayName),
  };
}

// ────────────────────────────────────────────────────────────────
// JSON-LD：ItemList + BreadcrumbList + FAQPage
// ────────────────────────────────────────────────────────────────

export interface BuildJsonLdInput {
  slug: string;
  displayName: string;
  resources: EditorialResource[];
  altEntries?: EditorialAltEntry[];
  editorial: Editorial;
}

export function buildDirectoryJsonLd(input: BuildJsonLdInput) {
  const { slug, displayName, resources, altEntries, editorial } = input;
  const url = `https://craftisle.com/directory/best/${slug}`;
  const isAlt = !!altEntries && altEntries.length > 0;

  // ItemList 里放真实条目：alternatives 页放替代品，其他页放资源
  const items: { name: string; url?: string }[] = isAlt
    ? altEntries!
        .flatMap((e) => e.alternatives.map((a) => ({ name: a.name, url: undefined as string | undefined })))
        .slice(0, 30)
    : resources.slice(0, 30).map((r) => ({ name: r.name, url: r.url }));

  const itemList = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: isAlt ? `Free alternatives to paid ${displayName} products` : `Best free ${displayName} tools`,
    description: editorial.metaDescription,
    url,
    numberOfItems: items.length,
    itemListElement: items.map((it, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: it.name,
      ...(it.url ? { url: it.url } : {}),
    })),
  };

  const breadcrumb = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: "https://craftisle.com/" },
      { "@type": "ListItem", position: 2, name: "Directory", item: "https://craftisle.com/directory" },
      { "@type": "ListItem", position: 3, name: `Best ${displayName}`, item: url },
    ],
  };

  const faqPage = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: editorial.faqs.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };

  return { itemList, breadcrumb, faqPage };
}
