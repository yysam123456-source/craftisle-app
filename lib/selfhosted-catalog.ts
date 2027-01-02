import { getAllResources, cleanDescription, hasContentPage, categoryHrefForName, type Resource } from "./fmhy-data";

/**
 * Self-hosted 目录（2026-12-28 新增）
 *
 * 背景：awesome-selfhosted 这套源里有 1211 个资源、86 个子分类，但站内只有
 * fmhy / free-for-dev / public-apis 三套分类有落地页。结果是：
 *   · 资源页的「分类」链接只能回落 /directory（用户点了不知道自己在哪一层）；
 *   · 「self-hosted feed reader」「self-hosted analytics」这类长尾查询完全没入口。
 *
 * 这里只给**内容够厚**的子分类开页：资源 ≥16 条，且每条都有真实描述（页面正文 3.9k–13k 字符）。
 * 低于这个门槛的继续回落目录总索引 —— 宁可不做，也不产出只有标题和几行链接的壳页。
 *
 * 文案要求（与站内其他页面的口径一致）：写清这一类到底解决什么、自托管的取舍在哪、
 * 按什么选，并且点名真实项目；不允许套模板换名词。
 */

export type SelfhostedPick = { name: string; note: string };

export type SelfhostedCatalogEntry = {
  /** URL 段：/directory/self-hosted/<slug> */
  slug: string;
  /** awesome-selfhosted 里的原始分类名，用于过滤资源 */
  sourceCategory: string;
  /** 页面 h1 */
  title: string;
  /** 浏览器 title 用的短名（h1 常超出 48 字符上限，见 lib/seo/title.ts） */
  shortTitle: string;
  /** 标题下方的副标题（一句话说清范围） */
  tagline: string;
  /** meta description */
  description: string;
  intro: [string, string];
  picks: SelfhostedPick[];
  faq: { q: string; a: string }[];
};

const MIN_RESOURCES = 16;

/* ────────────────────────────────────────────────────────────────────────────
 * 文案（21 个分类）
 * ──────────────────────────────────────────────────────────────────────────── */

export const CATALOG_ENTRIES: SelfhostedCatalogEntry[] = [
  {
    slug: "feed-readers",
    shortTitle: "Feed Readers",
    sourceCategory: "Feed Readers",
    title: "Self-hosted Feed Readers",
    tagline: "RSS and Atom readers you run yourself — the Google Reader replacement, 13 years late.",
    description:
      "Self-hosted RSS and Atom readers: FreshRSS, Miniflux, CommaFeed and more. Keep your feeds and read-state on your own server; no algorithm, no account.",
    intro: [
      "RSS never died; the reader died. Google Reader shut down in 2013 and the replacement that actually stuck for most people is a small PHP app on a VPS or a Raspberry Pi. What you get back is a chronological inbox of everything you chose to follow, with the read-state you built over years still intact.",
      "The trade-off is polling. A hosted reader checks feeds on someone else's schedule; a self-hosted one checks on yours, which means a cron interval, a database that grows quietly, and the occasional feed that truncates its full text so you need scraping rules.",
    ],
    picks: [
      { name: "FreshRSS", note: "The default choice: PHP, SQLite or Postgres, multi-user, and a Google Reader API that every mobile RSS client still speaks." },
      { name: "Miniflux", note: "A single Go binary with Postgres and an opinionated, minimal reading UI — faster than FreshRSS and less configurable, by design." },
      { name: "CommaFeed", note: "Java, runs on a small heap, and looks closest to the old Google Reader layout if muscle memory is what you miss." },
    ],
    faq: [
      { q: "Do I lose my subscriptions if I move readers?", a: "No. RSS readers import and export OPML files, which carry every feed URL and folder. Moving from Feedly or Inoreader to FreshRSS is an export and an import." },
      { q: "How often should a self-hosted reader poll?", a: "Every 15 to 30 minutes is enough for blogs and news. Polling faster looks like a bot to publishers, and most feeds do not update more often than that anyway." },
    ],
  },
  {
    slug: "analytics",
    shortTitle: "Web Analytics",
    sourceCategory: "Analytics",
    title: "Self-hosted Web Analytics",
    tagline: "Cookie-free, GDPR-friendly traffic analytics that keep the data on your server.",
    description:
      "Self-hosted analytics platforms: Plausible-style cookie-free tracking, Matomo, Umami, Aptabase and Superset. Own the raw data and skip the consent banner.",
    intro: [
      "The reason to run analytics yourself is not privacy as an ideology; it is that a pageview count should not require shipping a visitor's fingerprint to a third party, and a consent banner costs you conversions on every page. The tools here count without cookies, which in the EU is the difference between a banner and no banner.",
      "The trade-off is scale and interpretation. A self-hosted instance handles a personal blog or a few hundred thousand monthly pageviews comfortably; the moment you want funnels, cohort retention and session replay, you are either assembling them from a warehouse or paying for a product.",
    ],
    picks: [
      { name: "Plausible Analytics", note: "The one that made cookie-free analytics mainstream: one script tag, sub-1KB, aggregated metrics only, no personal data stored." },
      { name: "Matomo", note: "The heavy option, and the only one here with heatmaps, session recording and goal tracking out of the box. Needs MySQL and real resources." },
      { name: "Aptabase", note: "Analytics for apps rather than websites — built for mobile and desktop events, open source regardless of plan." },
    ],
    faq: [
      { q: "Is cookie-free analytics actually GDPR compliant?", a: "Aggregated, non-personal statistics generally avoid consent requirements, which is the legal basis these tools are built on. Your own jurisdiction and DPA guidance still govern — the tool removes the cookie, not your obligation to check." },
      { q: "Can I migrate historical data from Google Analytics?", a: "Not meaningfully. Session-based GA data and cookie-free aggregates are different shapes. Most people start the self-hosted instance fresh and keep GA read-only for the archive." },
    ],
  },
  {
    slug: "automation",
    shortTitle: "Automation & Workflows",
    sourceCategory: "Automation",
    title: "Self-hosted Automation",
    tagline: "Workflow engines and webhook glue: if this then that, on your own machine.",
    description:
      "Self-hosted automation: n8n, Activepieces, Huginn, changedetection.io and Airflow. Connect apps and schedule jobs without handing over credentials to a SaaS.",
    intro: [
      "Every hosted automation service asks for OAuth tokens to your mail, your files and your repos. That is the actual cost of Zapier-style convenience: a third party holding long-lived credentials. Running the engine yourself keeps those tokens inside your network, and the workflows keep working when the vendor changes its pricing tiers.",
      "The trade-off is operational: a workflow engine is a service that must stay up, because the moment it is down your scheduled jobs silently do not run. Expect to care about container restarts, queue backlogs and execution logs in a way you never did with a hosted tool.",
    ],
    picks: [
      { name: "n8n", note: "Node-based visual workflows with 400+ integrations and a fair-code licence. The closest drop-in for people leaving Zapier or Make." },
      { name: "Huginn", note: "The original self-hosted IFTTT: agents that watch, poll and react. Older, rougher, and still the most flexible for scraping-driven flows." },
      { name: "changedetection.io", note: "Not a general engine but the tool most people actually need: watch a page, diff it, notify. Setup is one container and five minutes." },
    ],
    faq: [
      { q: "What happens to scheduled jobs if the server reboots?", a: "Most engines (n8n, Airflow) persist schedules in their database and resume after restart, but executions that were mid-flight are usually lost. Configure restart policies and a health alert before you trust anything time-critical." },
      { q: "Do I still need API keys for each app?", a: "Yes — self-hosting changes who holds the credential, not whether one exists. The difference is that the token now lives in your database instead of a vendor's." },
    ],
  },
  {
    slug: "task-management",
    shortTitle: "Task Management",
    sourceCategory: "Task Management & To-do Lists",
    title: "Self-hosted Task Management",
    tagline: "To-do lists, kanban boards and project trackers that survive a vendor shutdown.",
    description:
      "Self-hosted task managers and to-do lists: Vikunja, Planka, Focalboard, AppFlowy and more. Kanban, GTD and shared boards with your data on your own server.",
    intro: [
      "Task tools are the category people most regret outsourcing, because the data is not portable in any useful way: years of projects, notes and completed items stuck behind an export button that produces a lossy JSON. Self-hosting makes the database yours, which is also the only real backup strategy.",
      "The trade-off is mobile polish. The hosted players have spent a decade on sync conflicts and offline editing; the open-source options are good on the web and uneven on phones, so check the client situation before you migrate a team.",
    ],
    picks: [
      { name: "Vikunja", note: "Lists, kanban and Gantt in one Go binary with a real mobile app — the most complete open-source Todoist replacement." },
      { name: "Planka", note: "A Trello clone that stays close to Trello: boards, cards, labels, drag-and-drop. Small footprint, honest scope." },
      { name: "Focalboard", note: "Notion-style boards with table and gallery views, shipped as a single container; best when tasks live next to documentation." },
    ],
    faq: [
      { q: "Can I import from Todoist or Trello?", a: "Vikunja imports Todoist backups and Trello JSON directly. Others usually need a CSV shuffle. Import before you invite anyone, not after." },
      { q: "Is real-time collaboration reliable?", a: "Web collaboration works; simultaneous offline edits on two devices are where these projects get fragile. Treat offline mode as read-mostly." },
    ],
  },
  {
    slug: "note-taking",
    shortTitle: "Note-taking",
    sourceCategory: "Note-taking & Editors",
    title: "Self-hosted Note-taking",
    tagline: "Markdown notebooks, wikis and outliners — your notes as plain files, not a subscription.",
    description:
      "Self-hosted note apps and editors: Obsidian-compatible servers, Memos, Joplin Server, flatnotes and draw.io. Markdown on your own disk, sync on your own terms.",
    intro: [
      "The note-taking category has one question that decides everything: do the notes outlive the app? A self-hosted Markdown store answers yes — the files are readable in any editor, forever. A proprietary block format answers no, no matter how good the UI is.",
      "The trade-off is sync. Plain files are trivial to back up and awful to merge; block-based apps sync beautifully and lock you in. The tools here sit on both sides of that line, so pick by whether you would rather debug a conflicted file or a missing feature.",
    ],
    picks: [
      { name: "Memos", note: "A single Go binary for quick timestamped notes — the closest self-hosted thing to a private Twitter timeline of your own thoughts." },
      { name: "flatnotes", note: "A folder of .md files with a web UI on top. No database, no import step, and you can walk away with the directory at any time." },
      { name: "Joplin Server", note: "Sync backend for the Joplin apps: end-to-end encrypted notes, sharing between users, and a migration path off Dropbox sync." },
    ],
    faq: [
      { q: "Are self-hosted notes searchable across the whole vault?", a: "Full-text search works well for Markdown stores (flatnotes, Joplin) and is weaker for block-based apps that store JSON. Check search before committing years of notes." },
      { q: "What is the safest backup for note data?", a: "The directory itself: rsync or restic the data folder nightly. A database dump is not enough if attachments live on a separate volume." },
    ],
  },
  {
    slug: "wikis",
    shortTitle: "Wikis & Docs",
    sourceCategory: "Wikis",
    title: "Self-hosted Wikis",
    tagline: "Documentation that lives with the team instead of in a vendor's tenancy.",
    description:
      "Self-hosted wiki and documentation platforms: BookStack, Wiki.js, Docmost, Outline alternatives. Structured knowledge base with search, permissions and version history.",
    intro: [
      "A wiki earns its keep when the pages are still accurate two years later, which is a permissions and review problem more than an editor problem. Self-hosted options let you put edit rights on the people who actually own a section, and keep the whole history in your own database.",
      "The trade-off is search quality and onboarding friction. Confluence-style spaces are comfortable because everyone already knows them; the open-source equivalents need you to decide the structure up front or you get a flat pile of orphan pages.",
    ],
    picks: [
      { name: "BookStack", note: "Books → chapters → pages, which is the structure that keeps a wiki from turning into spaghetti. PHP, MySQL, and easy to hand to non-technical editors." },
      { name: "Wiki.js", note: "Markdown-first with a good search index, multiple editors and granular ACLs; the most flexible engine in this list." },
      { name: "Docmost", note: "The Notion-like option: collaborative editing, nested pages, and a much shorter learning curve for teams arriving from Notion." },
    ],
    faq: [
      { q: "How do I stop a wiki from rotting?", a: "Give every section a named owner and a review date, and make the wiki the only place the answer exists. Tools do not fix staleness; ownership does." },
      { q: "Can I migrate from Confluence?", a: "BookStack and Wiki.js both have Confluence import paths, but expect to rebuild the space tree by hand. Import the content first, then restructure." },
    ],
  },
  {
    slug: "pastebins",
    shortTitle: "Pastebins & Snippets",
    sourceCategory: "Pastebins",
    title: "Self-hosted Pastebins",
    tagline: "Share a snippet with a link instead of pasting secrets into a public site.",
    description:
      "Self-hosted pastebin services: PrivateBin, Hastebin, Opengist, ByteStash and more. Encrypted, expiring, self-destructing text sharing on your own domain.",
    intro: [
      "Public pastebins are where credentials leak. A paste of a config file with a live token sits on someone else's server, indexed or not, until it is scraped. The self-hosted version keeps that link on a domain you control and, in most of these tools, encrypts the body in the browser so the server stores ciphertext.",
      "The trade-off is that a pastebin is a write-once, read-rarely service: it needs retention policy, not features. Decide up front whether pastes expire, whether they are searchable, and who can delete them.",
    ],
    picks: [
      { name: "PrivateBin", note: "Zero-knowledge by design: the encryption key rides in the URL fragment, so the server never sees plaintext. Burn-after-read and expiry built in." },
      { name: "Opengist", note: "Git-backed pastebin — every paste is a gist-style repository, which makes versioning and history a first-class feature." },
      { name: "ByteStash", note: "Snippet manager with syntax highlighting and folders, closer to a private code library than a one-off paste." },
    ],
    faq: [
      { q: "Is a self-hosted pastebin safe for secrets?", a: "Safer than a public one, especially with client-side encryption, but still the wrong tool for long-lived credentials. Use a secret manager for keys; use pastes for transient sharing." },
      { q: "Why do so many of these put the key in the URL?", a: "Because the URL fragment is never sent to the server. The key stays in the browser and the share link carries it — which is also why the link itself must be treated as the secret." },
    ],
  },
  {
    slug: "photo-galleries",
    shortTitle: "Photo Galleries",
    sourceCategory: "Photo Galleries",
    title: "Self-hosted Photo Galleries",
    tagline: "Your photos, your disk, your backup policy — not a 15 GB free tier.",
    description:
      "Self-hosted photo libraries: Immich, PhotoPrism, LibrePhotos, Ente and Chevereto. Face recognition, albums and mobile backup without a storage subscription.",
    intro: [
      "Photo storage is the one self-hosted category where the economics are impossible to argue with: a 4TB drive costs less than three years of a 2TB cloud plan, and the library stops being something a provider can reprice or shut down. The apps have caught up to the point where the mobile backup flow is genuinely usable.",
      "The trade-off is that you now own a library that only grows. Backups become a real discipline — the same disk cannot be both primary storage and the only copy — and face recognition needs CPU or a GPU to be tolerable.",
    ],
    picks: [
      { name: "Immich", note: "The current front-runner: Google Photos-style timeline, mobile auto-upload, face and object search. Moves fast, so pin versions." },
      { name: "PhotoPrism", note: "Older, steadier, excellent at browsing and tagging; weaker at multi-user and mobile upload than Immich." },
      { name: "Ente", note: "End-to-end encrypted photo storage with apps — the option when the threat model includes the server operator itself." },
    ],
    faq: [
      { q: "Will face recognition work without a GPU?", a: "It runs on CPU but slowly — a few hundred photos an hour on a NUC-class machine. Set it to index overnight or accept a smaller library." },
      { q: "How should I back up a self-hosted photo library?", a: "At minimum: primary disk plus a nightly restic/borg copy to a second device, and an offsite copy of the originals. Photos are the one dataset where a single-disk failure is unrecoverable grief." },
    ],
  },
  {
    slug: "media-management",
    shortTitle: "Media Library Management",
    sourceCategory: "Media Management",
    title: "Self-hosted Media Management",
    tagline: "Renaming, subtitles, metadata and library hygiene for a collection you already own.",
    description:
      "Self-hosted media management: Sonarr/Radarr-style automation, Bazarr subtitles, Tdarr transcoding and library organisers that keep naming and metadata consistent.",
    intro: [
      "Once a media library passes a few hundred files, the problem stops being playback and becomes bookkeeping: which episode is mis-numbered, which file has no subtitle, which copy is 40GB of the same movie. The tools in this category automate that hygiene rather than serving the video itself.",
      "The trade-off is coupling. These tools assume a naming convention, a download client and a media server; the automation is powerful exactly to the degree you let them rename and move files — which is also the degree to which a misconfiguration can reorganise your library badly.",
    ],
    picks: [
      { name: "Bazarr", note: "Subtitle companion for a Sonarr/Radarr setup: finds, syncs and upgrades subtitles per language automatically." },
      { name: "Tdarr", note: "Distributed transcoding across machines — shrinks a bloated library to a target codec without touching filenames." },
      { name: "Lidarr", note: "The music equivalent of the *arr stack: album-oriented renaming and metadata for a large audio collection." },
    ],
    faq: [
      { q: "Do these tools delete files?", a: "Some can, when a quality upgrade or a cleanup rule says so. Turn off deletion actions until you have watched the rename/move behaviour for a week." },
      { q: "Can I use them without a download client?", a: "Yes for the hygiene tools (Bazarr, Tdarr): they work on files already on disk. The *arr managers expect a client and are much less useful without one." },
    ],
  },
  {
    slug: "audio-streaming",
    shortTitle: "Music & Audio Streaming",
    sourceCategory: "Media Streaming - Audio Streaming",
    title: "Self-hosted Audio Streaming",
    tagline: "Stream your own music and audiobooks to any device, with no catalogue that vanishes.",
    description:
      "Self-hosted music and audiobook streaming: Navidrome, Airsonic, Audiobookshelf, Ampache and AzuraCast. Subsonic-compatible APIs, mobile apps, offline sync.",
    intro: [
      "Streaming your own library is mostly an API question: if the server speaks Subsonic, a dozen mature mobile apps already work, including offline caching. Pick a Subsonic-compatible server and the client problem solves itself.",
      "The trade-off is the metadata. A directory of FLAC files with bad tags streams badly — no album art, no artist grouping, wrong track order. Budget time for tagging before you blame the server, and check how each tool handles a 50,000-track scan.",
    ],
    picks: [
      { name: "Navidrome", note: "Single Go binary, Subsonic API, fast scanner, clean web UI. The default answer for music." },
      { name: "Audiobookshelf", note: "Purpose-built for audiobooks and podcasts: progress sync across devices, chapters, and a mobile app that actually resumes where you stopped." },
      { name: "AzuraCast", note: "Not a library streamer but a radio station in a box — scheduled playlists, live DJ, and a public stream URL for listeners." },
    ],
    faq: [
      { q: "Which mobile apps work with these servers?", a: "Anything Subsonic-compatible: Symfonium, DSub, play:Sub, substreamer and others. Audiobookshelf has its own app; Navidrome works through the Subsonic ecosystem." },
      { q: "Will transcoding kill a small server?", a: "Live transcoding is the expensive part. On a low-power box, prefer direct play of formats your clients support and transcode only for the ones that do not." },
    ],
  },
  {
    slug: "internet-of-things",
    shortTitle: "Home Automation & IoT",
    sourceCategory: "Internet of Things (IoT)",
    title: "Self-hosted IoT & Home Automation",
    tagline: "Hubs, brokers and dashboards where a cloud outage does not lock your front door.",
    description:
      "Self-hosted home automation and IoT: Home Assistant, Domoticz, EMQX, Node-RED and evcc. Local control for lights, sensors, MQTT and EV charging.",
    intro: [
      "The argument for local home automation is not privacy, it is uptime: a cloud-dependent bulb stops obeying when the vendor's region has an incident, and a cloud-dependent lock is a worse idea than that. Local hubs keep automations running when the internet does not.",
      "The trade-off is that you inherit the integration maintenance. Every device firmware update is a possible break, and the hub becomes a piece of critical infrastructure in the house — put it on a UPS and back up its configuration like you mean it.",
    ],
    picks: [
      { name: "Home Assistant", note: "The ecosystem, not just a hub: 2000+ integrations, local-first, and automations that survive without the cloud." },
      { name: "EMQX", note: "An MQTT broker built for scale — the message backbone under most serious local sensor networks." },
      { name: "evcc", note: "Charges an electric car from your own solar surplus instead of the grid; the practical, money-saving end of home automation." },
    ],
    faq: [
      { q: "What happens to automations during an internet outage?", a: "Locally-executed automations keep running; anything calling a cloud API (voice assistants, some device clouds) stops. Design critical paths — lights, heating, locks — to be fully local." },
      { q: "Do I need Zigbee or Z-Wave hardware?", a: "For battery sensors, yes: a USB coordinator plus the hub's integration is the standard pattern. Wi-Fi devices avoid the dongle but crowd your network and often still depend on a vendor cloud." },
    ],
  },
  {
    slug: "web-servers",
    shortTitle: "Web Servers & Proxies",
    sourceCategory: "Web Servers",
    title: "Self-hosted Web Servers",
    tagline: "The thing at the bottom of the stack: serving files, terminating TLS, proxying everything else.",
    description:
      "Web servers and reverse proxies for self-hosting: Caddy, Nginx, Apache, BunkerWeb and lightweight alternatives. TLS automation, virtual hosts, security defaults.",
    intro: [
      "Almost every other tool in this directory sits behind one of these. The decision is usually made in five minutes and then lives for years, so it is worth choosing on two axes: how much of the TLS and proxy configuration is automatic, and how much of it you want to be automatic.",
      "The trade-off is explicit configuration versus convention. Nginx gives you total control and expects you to keep it correct; Caddy assumes HTTPS and gets out of the way; BunkerWeb decides a lot of security defaults for you. All three are fine — the wrong pick is the one whose model fights your habits.",
    ],
    picks: [
      { name: "Caddy", note: "Automatic HTTPS by default, one-line reverse proxies, and a config file short enough to read in full. The best default for a new self-hosted box." },
      { name: "Nginx", note: "The workhorse: every tutorial assumes it, performance is excellent, and the config is expressive once you internalise the block structure." },
      { name: "BunkerWeb", note: "A security-first reverse proxy — WAF rules, rate limits and bot filtering on by default, which is the opposite of the usual DIY posture." },
    ],
    faq: [
      { q: "Caddy or Nginx for a first self-hosted server?", a: "Caddy, unless you already know Nginx. Certificate automation and sane defaults remove the two most common first-week failures." },
      { q: "Should the web server face the internet directly?", a: "Put it behind a CDN or a tunnel when you can. Exposing origin means every scanner finds you; a Cloudflare tunnel or a reverse proxy on a VPS hides the home IP." },
    ],
  },
  {
    slug: "file-transfer-upload",
    shortTitle: "File Drop & Upload",
    sourceCategory: "File Transfer - Single-click & Drag-n-drop Upload",
    title: "Self-hosted File Drop",
    tagline: "Receive a file from someone without asking them to sign up for anything.",
    description:
      "Self-hosted file drop and upload services: file.io alternatives, Chibisafe, Zipline, Send and single-click upload tools with expiring links.",
    intro: [
      "Sending a large file is still unsolved by email, and every hosted transfer service wants an account, a subscription or an expiry you cannot control. A drop endpoint on your own domain lets you hand a client one link and decide the retention yourself.",
      "The trade-off is that you are now hosting other people's files: an open upload endpoint will be found and abused. Rate limits, size caps, expiry and virus scanning are not optional features here — they are the difference between a utility and an incident.",
    ],
    picks: [
      { name: "Chibisafe", note: "A polished file host with albums, thumbnails and API keys; the closest thing to a private imgur/filebin combo." },
      { name: "Zipline", note: "Fast single-binary upload server with a focus on screenshots and short links — good for a team's shared clipboard." },
      { name: "Send", note: "Firefox Send's successor: end-to-end encrypted, expiring file links. Best when the content is sensitive and short-lived." },
    ],
    faq: [
      { q: "How do I stop an upload endpoint being abused?", a: "Authenticate uploads or gate them behind a token, cap file size and total storage, expire links by default, and rate limit per IP. An open anonymous endpoint gets found within days." },
      { q: "Should uploads be encrypted at rest?", a: "If the files are client work or personal data, yes — either client-side (Send) or full-disk/volume encryption. A stolen disk should not become a data breach." },
    ],
  },
  {
    slug: "money-budgeting-and-management",
    shortTitle: "Budgeting & Finance",
    sourceCategory: "Money, Budgeting & Management",
    title: "Self-hosted Budgeting & Finance",
    tagline: "Envelope budgets and expense tracking where the transaction history stays yours.",
    description:
      "Self-hosted personal finance: Actual Budget, Firefly III, Maybe and expense trackers. Envelope budgeting, bank import via CSV, and full ownership of your ledger.",
    intro: [
      "Financial data is the most sensitive dataset a household owns, and it is also the one most commonly handed to a SaaS with a subscription. Self-hosting keeps the ledger local, which changes the failure mode: no vendor can lock you out, but nobody else is doing your backups either.",
      "The trade-off is bank connectivity. Hosted tools aggregate accounts automatically; the self-hosted path is CSV import, SimpleFIN, or manual entry. That friction is the reason most people who try this go back — and the reason it works for those who stay.",
    ],
    picks: [
      { name: "Actual Budget", note: "Envelope budgeting that mirrors YNAB closely, local-first, with optional SimpleFIN sync. The most direct YNAB replacement." },
      { name: "Firefly III", note: "Double-entry bookkeeping for personal finance: rules, budgets, reports, and imports from dozens of bank CSV formats." },
      { name: "Maybe", note: "Net-worth and portfolio oriented — better for investments and accounts than for day-to-day envelope budgeting." },
    ],
    faq: [
      { q: "Can I get automatic bank sync without a hosted service?", a: "Rarely, and never universally. SimpleFIN covers many US institutions; elsewhere it is CSV import or manual entry. Plan for the friction rather than expecting it to disappear." },
      { q: "How do I back up financial data properly?", a: "Nightly database dump plus encrypted offsite copy, and a restore test at least once. This is the one dataset where an untested backup is not a backup." },
    ],
  },
  {
    slug: "software-development-project-management",
    shortTitle: "Git Forges & Dev PM",
    sourceCategory: "Software Development - Project Management",
    title: "Self-hosted Code Forges & Project Management",
    tagline: "Git hosting, issues and CI that a small team can actually run.",
    description:
      "Self-hosted Git forges and dev project management: Gitea, Forgejo, GitLab alternatives, Fossil and issue trackers with built-in CI.",
    intro: [
      "A private Git remote is the entry point to self-hosting for most developers, and the calculus is simple: GitHub is free but it is also the account your CI, your releases and your package registry hang off. A local forge costs a container and removes a dependency that has caused outages for entire teams.",
      "The trade-off is the long tail: code search, Actions marketplace breadth, vulnerability scanning and the network effects of pull requests from strangers. For a private team repo, none of that matters; for an open-source project that wants outside contributors, it does.",
    ],
    picks: [
      { name: "Forgejo", note: "The community-governed fork of Gitea: same light footprint, Actions-compatible CI, and a governance model that will not change licence on you." },
      { name: "Gitea", note: "Single Go binary, runs on a Pi, built-in issues/PRs/wiki/packages. The simplest complete private Git service." },
      { name: "GitLab CE", note: "When you need the whole DevOps chain — CI runners, container registry, SAST — and have the 4GB+ of RAM it expects." },
    ],
    faq: [
      { q: "Can I mirror my GitHub repos here?", a: "Yes: Gitea and Forgejo both support pull and push mirrors, so you can keep GitHub as the public face and the local forge as the durable copy." },
      { q: "How much RAM does a small forge need?", a: "Gitea/Forgejo idle under a few hundred MB; GitLab CE wants several GB. For a team under ten, the light option is the right default." },
    ],
  },
  {
    slug: "content-management-systems",
    shortTitle: "CMS & Publishing",
    sourceCategory: "Content Management Systems (CMS)",
    title: "Self-hosted CMS",
    tagline: "Publishing platforms that do not turn your archive into a hostage.",
    description:
      "Self-hosted content management systems: WordPress, Ghost, Strapi, Directus, Payload and static-first headless CMS options with your data in your own database.",
    intro: [
      "A CMS decision is mostly a decision about the next five years of your archive. Self-hosted means the content lives in a database you can dump, which is the difference between migrating and rebuilding when the platform changes direction.",
      "The trade-off has shifted: classic monolithic CMSs are easy to start and expensive to keep secure, while headless systems are clean and require you to build the front end. The right pick depends on whether you want a product or a toolkit.",
    ],
    picks: [
      { name: "Ghost", note: "Publishing and newsletters in one, with memberships and Stripe built in. The most focused option if the content is editorial." },
      { name: "Directus", note: "A database-first headless CMS: point it at Postgres and it gives you an admin UI, roles and APIs without owning your schema." },
      { name: "Strapi", note: "Node-based headless CMS with a mature plugin ecosystem — good when content types are a product decision, not a page decision." },
    ],
    faq: [
      { q: "Is WordPress still a reasonable self-hosted choice?", a: "For a content site with plugins you rely on, yes — but budget for update discipline and security hardening. It is the most attacked CMS in existence." },
      { q: "Headless or monolithic?", a: "Monolithic if you want to publish today and never think about a front end. Headless if the content feeds an app, multiple sites, or a team that needs structured data." },
    ],
  },
  {
    slug: "communication-social-networks-and-forums",
    shortTitle: "Forums & Communities",
    sourceCategory: "Communication - Social Networks and Forums",
    title: "Self-hosted Communities & Forums",
    tagline: "Federated social and forum software where the community owns the instance.",
    description:
      "Self-hosted social platforms and forums: Discourse, Mastodon, Lemmy, Flarum, NodeBB and federated alternatives. Moderation tools and community ownership.",
    intro: [
      "Running a community is a moderation problem with a hosting bill attached. Self-hosting gives you the moderation levers — rules, roles, retention, defederation — and removes the platform's ability to change them under you.",
      "The trade-off is that a forum only works if it has members, and federation moves the problem rather than solving it: your instance is discoverable, but so is every other one, and defederation decisions ripple in ways a private forum never had to consider.",
    ],
    picks: [
      { name: "Discourse", note: "The serious forum: trust levels, excellent moderation tooling, and a real email digest engine. Needs 2GB+ RAM and a mail setup." },
      { name: "Flarum", note: "Light, modern forum software that gets out of the way — a good fit for a small product community." },
      { name: "Lemmy", note: "Federated link aggregator: Reddit-shaped communities that can talk to other instances. Operationally heavier than a plain forum." },
    ],
    faq: [
      { q: "What is the real cost of running a forum?", a: "Not the server — the moderation. Assume a few hours a week for a small active community, and write the rules before the first spam wave, not after." },
      { q: "Do I need email deliverability for a forum?", a: "Discourse effectively does, for digests and password resets. Configure SPF/DKIM and a transactional provider, or signups will silently fail." },
    ],
  },
  {
    slug: "custom-communication-systems",
    shortTitle: "Team Chat",
    sourceCategory: "Communication - Custom Communication Systems",
    title: "Self-hosted Team Communication",
    tagline: "Chat, voice and notification buses for teams that would rather not use a hosted workspace.",
    description:
      "Self-hosted team chat and communication infrastructure: Mattermost, Rocket.Chat, Matrix, Apprise and realtime messaging backends.",
    intro: [
      "Team chat is sticky: once a workspace holds the history of decisions, moving costs more than the subscription. That is exactly why self-hosting it is worth doing before the history matters, and why Mattermost and Rocket.Chat exist as drop-in Slack shapes.",
      "The trade-off is mobile push. Hosted chat pushes notifications through Apple and Google for free; self-hosted needs a push proxy, a build of the app, or a paid relay. Check that path before migrating a team that lives on phones.",
    ],
    picks: [
      { name: "Mattermost", note: "The Slack-shaped option: channels, threads, playbooks, and a mature enterprise story if you need compliance features." },
      { name: "Rocket.Chat", note: "Chat plus omnichannel support; heavier than Mattermost but includes live chat and voice in the core." },
      { name: "Matrix (Synapse)", note: "Protocol rather than product: bridges to Slack/WhatsApp/Telegram and lets you pick any client. Most flexible, most operational work." },
    ],
    faq: [
      { q: "Will mobile notifications work on a self-hosted chat?", a: "Usually via a push proxy the project runs (Mattermost, Matrix) or a relay you pay for. Budget for it — without push, a team will drift back to WhatsApp." },
      { q: "Can I bridge my existing Slack?", a: "Matrix bridges exist for Slack and most other networks, but they are best-effort: threading and formatting degrade. Bridge as a transition, not a destination." },
    ],
  },
  {
    slug: "self-hosting-solutions",
    shortTitle: "Turnkey Platforms",
    sourceCategory: "Self-hosting Solutions",
    title: "Self-hosting Platforms & Installers",
    tagline: "The layer that installs, updates and backs up everything else for you.",
    description:
      "Self-hosting platforms and turnkey stacks: YunoHost, CasaOS, Umbrel, CapRover, Dokploy and appliance-style distributions that manage apps for you.",
    intro: [
      "The hardest part of self-hosting is not any single app, it is the twelfth one: ports, certificates, updates and backups for services you set up months ago and no longer remember. These platforms exist to make that repeatable, and they are the right starting point if you have never run a server.",
      "The trade-off is abstraction debt. A one-click installer hides the compose file and the reverse proxy until something breaks, at which point you need to understand what it built for you. That is a fair deal for a home lab and a poor one for anything you are accountable for.",
    ],
    picks: [
      { name: "YunoHost", note: "Debian-based with per-app users, SSO and automatic Let's Encrypt — the most complete 'distribution' of the lot." },
      { name: "CasaOS", note: "A friendly app store and dashboard on top of Docker; the lowest-friction way to turn a mini PC into a home server." },
      { name: "Dokploy", note: "Deploy-your-own-Heroku: Git push to containers with Traefik routing. Aimed at developers rather than appliance users." },
    ],
    faq: [
      { q: "Should I start with a platform or plain Docker?", a: "Platform if you are new and want results this weekend; plain Docker Compose if you intend to learn what is actually running. Both end up in the same place eventually." },
      { q: "Can I move apps off a platform later?", a: "Usually by extracting the underlying compose file and volumes. Do that before you have twenty apps, not after — the migration is proportional to the sprawl." },
    ],
  },
  {
    slug: "everything-else",
    shortTitle: "Apps: Everything Else",
    sourceCategory: "Miscellaneous",
    title: "Self-hosted Apps: Everything Else",
    tagline: "68 small tools that fit no category and still earn a place on your server.",
    description:
      "Self-hosted miscellany: 2FAuth for TOTP codes, asciinema for terminal recordings, Baby Buddy for infant logs, ASCII art and status pages — the odds and ends of a homelab.",
    intro: [
      "Every software list grows a junk drawer, and this is where the good stuff ends up: a TOTP vault because phone authenticator apps lose their backup, a terminal recorder because a bug report needs a replay, a baby log because remembering the last feed is a cognitive tax nobody should pay.",
      "The trade-off with a drawer is discoverability. Nobody searches for these by category — they search for the specific annoyance. So read this list as a set of small, independent fixes rather than a stack: most people adopt one or two, never the whole set.",
    ],
    picks: [
      { name: "2FAuth", note: "A self-hosted TOTP vault: scan the QR once and your codes live in a database you can back up, instead of a phone you might lose." },
      { name: "asciinema", note: "Records a terminal session as a replayable cast file — the fastest way to show someone a bug without a screen recording." },
      { name: "Baby Buddy", note: "Feeding, sleep and nappy logging with charts, built for tired parents who need to answer 'when was the last one' at 3am." },
    ],
    faq: [
      { q: "Why is this category so much bigger than the others?", a: "Because upstream files anything that does not match an existing bucket here, and its twenty most-used entries are genuinely different tools. It is a long tail by construction, not an editorial choice." },
      { q: "How do I find something specific in a list like this?", a: "Search the page for the job, not the name: 'TOTP', 'screen recording', 'status page'. These tools are adopted one annoyance at a time." },
    ],
  },
  {
    slug: "e-commerce",
    shortTitle: "E-commerce Engines",
    sourceCategory: "E-commerce",
    title: "Self-hosted E-commerce",
    tagline: "Storefronts where the product catalogue and the customer list are yours.",
    description:
      "Self-hosted e-commerce platforms: Medusa, Saleor, Bagisto, WooCommerce and headless storefront engines. Own the catalogue, orders and customer data.",
    intro: [
      "The case for self-hosted commerce is margin and data: a hosted storefront takes a cut and keeps the customer relationship, while an open-source engine puts the catalogue, the orders and the email list in a database you control.",
      "The trade-off is that payments, tax and shipping are the product. Any commerce engine is a thin shell around Stripe, a tax service and a carrier API — budget for those integrations and for the PCI scope that never quite goes away.",
    ],
    picks: [
      { name: "Medusa", note: "Headless Node commerce with modular payments and fulfilment; the modern default for a developer-led storefront." },
      { name: "Saleor", note: "GraphQL-first, Python, built for multi-channel — heavier, but the API surface is the cleanest here." },
      { name: "Bagisto", note: "Laravel-based with a real admin panel and multi-warehouse support; the least surprising choice for a classic store." },
    ],
    faq: [
      { q: "Do I need PCI compliance for a self-hosted store?", a: "If card data never touches your server (hosted Stripe Checkout or Elements), your scope is greatly reduced. Never store raw card numbers — that is the line that turns a shop into a compliance project." },
      { q: "Can I migrate from Shopify?", a: "Products and customers export as CSV and import cleanly. Orders, subscriptions and SEO redirects are the parts that need manual work." },
    ],
  },
  {
    slug: "file-transfer-and-synchronization",
    shortTitle: "File Sync",
    sourceCategory: "File Transfer & Synchronization",
    title: "Self-hosted File Sync",
    tagline: "Dropbox-style sync where the server is a folder on your own disk.",
    description:
      "Self-hosted file sync and sharing: Nextcloud, Syncthing, Seafile, ownCloud and rclone-based setups. Selective sync, versioning, and share links on your domain.",
    intro: [
      "Sync is the category with the strongest case for self-hosting, because the hosted plans price storage rather than usage and the lock-in is your entire working set of files. Nextcloud is the household name; Syncthing is the purist answer; Seafile is the one that scales without falling over.",
      "The trade-off is conflict handling. Every sync tool has a different opinion about two edits to the same file, and the answer ranges from a clean conflict copy to a silent overwrite. Test that behaviour deliberately before it happens to a document you care about.",
    ],
    picks: [
      { name: "Syncthing", note: "Peer-to-peer, no central server required, encrypted transport. Best for device-to-device sync when nobody else needs access." },
      { name: "Nextcloud", note: "The full suite: files, calendars, contacts, sharing, and a large app ecosystem. Heavier, PHP-based, and the obvious pick if you want more than sync." },
      { name: "Seafile", note: "Block-level sync that stays fast with large libraries; the option when a folder has tens of thousands of files." },
    ],
    faq: [
      { q: "Syncthing or Nextcloud?", a: "Syncthing if the goal is keeping devices identical with no server to administer. Nextcloud if you need share links, calendars, or other people to access files." },
      { q: "How much storage does versioning cost?", a: "Plan for 20–50% overhead depending on retention. File versioning is the feature people miss most after a bad sync — keep it on." },
    ],
  },
  {
    slug: "document-management",
    shortTitle: "Document Management",
    sourceCategory: "Document Management",
    title: "Self-hosted Document Management",
    tagline: "Scan, index and retrieve paperwork without a filing cabinet or a subscription.",
    description:
      "Self-hosted document management: Paperless-ngx, Docspell, Mayan EDMS and OCR pipelines that index scanned paperwork with tags and full-text search.",
    intro: [
      "The actual problem with paperwork is retrieval, not storage: a scanned invoice is worthless if finding it takes ten minutes. Paperless-ngx solved this for home users by combining OCR, automatic tagging and a search that works on the text inside the scan.",
      "The trade-off is the ingest discipline. Automatic tagging is a suggestion, not a filing system — the value comes from consistent correspondent/document-type rules, which means an hour of setup before the library is usable.",
    ],
    picks: [
      { name: "Paperless-ngx", note: "OCR plus full-text search plus a consumer-friendly UI; the default for personal and small-office paperwork." },
      { name: "Docspell", note: "Scala-based with strong classification and multi-user support; better than Paperless when several people file into one archive." },
      { name: "Mayan EDMS", note: "Enterprise-shaped document management with workflows and metadata; heavier, and the right fit only when audit trails matter." },
    ],
    faq: [
      { q: "Does OCR work on non-English documents?", a: "Tesseract handles most Latin-script languages with a language pack; CJK works but needs the right trained data and tolerates worse scan quality." },
      { q: "What file formats should I feed it?", a: "PDF with a text layer, or images at 300dpi. Re-encoding to JPEG at low quality is the most common reason OCR output is garbage." },
    ],
  },
];

/* ────────────────────────────────────────────────────────────────────────────
 * 数据层：把 awesome-selfhosted 的原始条目整理成可渲染的条目
 *
 * 原始 description 形如：
 *   "Irrationally minimal RSS feed reader. ([Demo](https://…)) `MIT` `Nodejs`"
 * 直接渲染会露出裸 markdown，所以这里剥出 demo/source 链接与 license/language 标记。
 * ──────────────────────────────────────────────────────────────────────────── */

export type CatalogItem = {
  id: string;
  name: string;
  url: string;
  summary: string;
  license?: string;
  language?: string;
  demoUrl?: string;
  sourceUrl?: string;
  /** 站内是否有编辑评测页（有则卡片链站内，形成内链） */
  hasReview: boolean;
};

const LANG_HINTS = /^(Nodejs|PHP|Python|Go|Rust|Java|Ruby|JavaScript|TypeScript|C\+\+|C|C#|\.NET|Elixir|Erlang|Perl|Scala|Kotlin|Swift|Haskell|Lua|Shell|Docker|D|OCaml|Clojure|R|Dart|Julia|Nim|Crystal|Zig|HTML|CSS|Vue|React|Deno)$/i;

/** 把一条 selfhosted 资源的原始 description 拆成 summary + 标签 */
export function parseSelfhostedItem(r: Resource): CatalogItem {
  const raw = r.description || "";
  const demoUrl = /\[Demo\]\((https?:\/\/[^)\s]+)\)/i.exec(raw)?.[1];
  const sourceUrl = /\[Source Code\]\((https?:\/\/[^)\s]+)\)/i.exec(raw)?.[1] ||
    (/github\.com/i.test(r.url || "") ? r.url : undefined);

  let summary = raw
    // 括号包住的链接块：([Demo](…)) / ([Source Code](…)) / ([Clients](…))
    .replace(/\(\[[^\]]+\]\([^)]*\)\)/g, " ")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1");

  const ticks = Array.from(summary.matchAll(/`([^`]+)`/g)).map((m) => m[1].trim());
  summary = summary
    .replace(/`[^`]*`/g, " ")
    .replace(/^[\s\-–—:*]+/, "")
    .replace(/\s{2,}/g, " ")
    .trim();

  const license = ticks.find((t) => !LANG_HINTS.test(t)) || r.license || undefined;
  const language = ticks.find((t) => LANG_HINTS.test(t)) || undefined;

  summary = cleanDescription(summary, 320);

  return {
    id: r.id,
    name: r.name,
    url: r.url,
    summary,
    license,
    language,
    demoUrl,
    sourceUrl,
    hasReview: hasContentPage(r.id),
  };
}

let _allSelfhosted: Resource[] | null = null;
function selfhostedPool(): Resource[] {
  if (_allSelfhosted) return _allSelfhosted;
  _allSelfhosted = getAllResources().filter((r) => (r.source || "") === "awesome-selfhosted");
  return _allSelfhosted;
}

/** 该分类下的条目：有站内评测的排前，其次按描述厚度，最后按名称 */
const _itemsCache = new Map<string, CatalogItem[]>();
export function getCatalogItems(category: string): CatalogItem[] {
  const cached = _itemsCache.get(category);
  if (cached) return cached;
  const out = selfhostedPool()
    .filter((r) => r.category === category && r.name && r.url)
    .map(parseSelfhostedItem)
    .sort((a, b) => {
      if (a.hasReview !== b.hasReview) return a.hasReview ? -1 : 1;
      if (b.summary.length !== a.summary.length) return b.summary.length - a.summary.length;
      return a.name.localeCompare(b.name);
    });
  _itemsCache.set(category, out);
  return out;
}

export function getCatalogBySlug(slug: string): SelfhostedCatalogEntry | undefined {
  return CATALOG_ENTRIES.find((e) => e.slug === slug);
}

/** 只返回真正达到门槛、且有资源的分类（防止文案写了但数据没到位） */
let _published: (SelfhostedCatalogEntry & { count: number })[] | null = null;
export function getPublishedEntries(): (SelfhostedCatalogEntry & { count: number })[] {
  if (_published) return _published;
  _published = CATALOG_ENTRIES.map((e) => ({ ...e, count: getCatalogItems(e.sourceCategory).length })).filter(
    (e) => e.count >= MIN_RESOURCES,
  );
  return _published;
}

export function getPublishedSlugs(): string[] {
  return getPublishedEntries().map((e) => e.slug);
}

/** 兄弟分类（用于页脚互链，按规模排序，最多 limit 条） */
export function getSiblingEntries(slug: string, limit = 6): { slug: string; title: string; count: number }[] {
  return getPublishedEntries()
    .filter((e) => e.slug !== slug)
    .sort((a, b) => b.count - a.count)
    .slice(0, limit)
    .map((e) => ({ slug: e.slug, title: e.title, count: e.count }));
}

/**
 * 资源详情页「分类」链接的落点。
 * self-hosted 分类在其目录页上线前只能回落 /directory，用户点进去不知道自己在哪一层；
 * 上线后指向对应分类页，其余来源仍走 categoryHrefForName。
 */
export function resourceCategoryHref(categoryName?: string): string {
  if (!categoryName) return "/directory";
  const hit = CATALOG_ENTRIES.find((e) => e.sourceCategory === categoryName);
  if (hit && getCatalogItems(hit.sourceCategory).length >= MIN_RESOURCES) {
    return `/directory/self-hosted/${hit.slug}`;
  }
  return categoryHrefForName(categoryName);
}
