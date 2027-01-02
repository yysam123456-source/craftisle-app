"use client";

import { useState, useMemo, useEffect, useRef } from "react";
import { trackClientEvent } from "@/lib/client-track";
import { RequestToolForm } from "@/components/feedback/RequestToolForm";
import { Button } from "@/components/ui/button";
import {
  GlassCard,
  GlassCardContent,
  GlassCardHeader,
  GlassCardTitle,
  GlassCardDescription,
} from "@/components/ui/glass-card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import Link from "next/link";
import { toolStyleOf, type ToolStyle } from "@/lib/tool-style";
import {
  Search, X, Star, ArrowRight,
  FileText, Image, ImageIcon, Palette, Cpu, Shield, Code, Type, Layers,
  // Image tools - unique icons
  Minus, ArrowRightLeft, RotateCw, Palette as ColorPalette, ScanLine,
  Fingerprint, FileImage, Info, Frame, Droplets, Sun, Scissors, Sparkles,
  User, Camera, ImagePlus, Grid3X3, Wand2, Eye, Contrast, Crop, ZoomIn,
  Download, LockOpen, Hash, FileSearch, PenTool, Stamp, CircleDot,
  Copy, AlertTriangle, PlusCircle, Volume2, TrendingUp,
  // Encryption
  KeyRound,
  // Formatters
  Braces, FileJson, GitCompare, ListOrdered, Quote, CodeXml,
  // Converters
  ArrowLeftRight, Binary, FileCode, Globe,
  // Generators
  QrCode, TextCursorInput, Shuffle, Box, AtSign,
  // Text
  AlignLeft, CaseUpper, FlipHorizontal, BarChart3,
  Quote as QuoteIcon, Link2Off, MinusCircle, RefreshCw, Split, WrapText, Repeat,
  // Network
  Calculator, Wifi, Radio, Monitor,
  // Utilities
  Timer, Clock, AlarmClock, TimerOff, Gamepad2, Keyboard, MousePointer,
  Dice1, Trophy,
  // Time
  CalendarDays, Clock4, Hourglass, CalendarRange,
  // Other
  FileDiff, CheckSquare, ArrowDownUp, ArrowUpCircle, ArrowDownCircle,
  ArrowRightCircle, ArrowLeftCircle, ListChecks, SortAsc, Filter,
  FileSpreadsheet, Table, FileOutput, Play, Pencil, Database, Film, FolderOpen,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { CATEGORY_LIST } from "@/lib/tool-categories";
import { imageToolIds } from "@/lib/image-tools/ids";
import type { SlimTool } from "@/lib/tool-slim";
import { useFavorites } from "@/hooks/use-favorites";
import { StarButton } from "@/components/star-button";
import { getInputTypes, INPUT_TYPES, type InputType } from "@/lib/tool-input-types";
import { isLocalTool } from "@/lib/tool-privacy";
import { buildIntentIndex, matchTools } from "@/lib/tool-intent";
import { useRecentlyUsed } from "@/hooks/use-recently-used";

type SortMode = "Recommended" | "Popular" | "Recently used" | "A–Z";

export function ToolsClient({
  toolDirs,
  initialCategory = null,
  slimTools = {},
}: {
  toolDirs: string[];
  initialCategory?: string | null;
  /**
   * `{ slug: {title, desc, icon, badge, category, stars, external} }`.
   * Built on the server from toolMeta (architecture doc §2.9) — this component
   * must never import `@/lib/tools`, otherwise the whole ~500 KB record of FAQ
   * and prose copy lands in the shared client chunk of every /tools page.
   */
  slimTools?: Record<string, SlimTool>;
}) {
  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState<string | null>(initialCategory);
  const [showFavoritesOnly, setShowFavoritesOnly] = useState(false);
  const [activeInputType, setActiveInputType] = useState<InputType | null>(null);
  const [localOnly, setLocalOnly] = useState(false);
  const [sortMode, setSortMode] = useState<SortMode>("Recommended");
  // 首屏只渲染固定数量的卡片：599 张全量 SSR 会让 /tools 的 HTML 涨到 2.5 MB，
  // 移动端首屏要十几秒。全量内链由 /categories/* 与各工具页 relatedTools 承担，
  // 这里只在「用户主动展开 / 检索 / 筛选」时才渲染剩余部分。
  const [showAll, setShowAll] = useState(false);
  const { favorites, toggle, isFavorited } = useFavorites();
  const { recent } = useRecentlyUsed();

  /**
   * 🔴 2026-12-21（Vercel 回源降耗）：`?category=` 的初始筛选从服务端搬到客户端。
   * 服务端页面不再接收 searchParams，`/tools` 因此回到静态可缓存（IR/ISR），
   * 不再每次访问都输出 `no-store` 并从源站重算 75 KB。
   * 分类白名单从 slimTools 派生，避免为此 import @/lib/tools（会把 ~500 KB 文案打进客户端 chunk）。
   */
  useEffect(() => {
    if (typeof window === "undefined") return;
    const sp = new URLSearchParams(window.location.search);
    // ?q=：从首页搜索框 / 404 / 外链进来的检索词直接填进搜索框（之前只有 ?category= 生效）
    const query = sp.get("q");
    if (query) setSearch(query);
    const q = sp.get("category");
    if (!q) return;
    const allowed = new Set(
      Object.values(slimTools)
        .map((t) => t?.category)
        .filter((c): c is string => Boolean(c)),
    );
    if (allowed.has(q)) setActiveCategory(q);
    // 仅在首帧后执行一次；slimTools 为服务端构建的稳定引用
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── 每个工具独立的图标 + 渐变色映射 ──
  const TOOL_STYLE_MAP: Record<string, { from: string; to: string; icon: React.FC<any> }> = {
    // === Encryption & Hashing ===
    "aes-des":       { from: "#ef4444", to: "#f97316", icon: Shield },
    "bcrypt":        { from: "#ef4444", to: "#dc2626", icon: KeyRound },
    "hash":          { from: "#8b5cf6", to: "#a855f7", icon: Hash },
    "jwt":           { from: "#f97316", to: "#ef4444", icon: LockOpen },

    // === Formatters ===
    "json-formatter":  { from: "#f59e0b", to: "#eab308", icon: FileJson },
    "json-studio":     { from: "#8b5cf6", to: "#6366f1", icon: Braces },
    "json-minify":     { from: "#f59e0b", to: "#d97706", icon: Braces },
    "json-comparison": { from: "#f59e0b", to: "#eab308", icon: GitCompare },
    "html-formatter":  { from: "#f97316", to: "#ea580c", icon: CodeXml },
    "sql-formatter":   { from: "#3b82f6", to: "#2563eb", icon: Code },
    "yaml-formatter":  { from: "#ea580c", to: "#dc2626", icon: FileText },
    "html-escape":     { from: "#f97316", to: "#ea580c", icon: CodeXml },

    // === Converters / Encoders ===
    "base64":         { from: "#22c55e", to: "#10b981", icon: ArrowLeftRight },
    "base32":         { from: "#22c55e", to: "#16a34a", icon: Binary },
    "base58":         { from: "#22c55e", to: "#15803d", icon: Hash },
    "radix-converter":{ from: "#22c55e", to: "#10b981", icon: Binary },
    "csv-json":       { from: "#22c55e", to: "#10b981", icon: FileSpreadsheet },
    "csv-studio":     { from: "#0ea5e9", to: "#2563eb", icon: BarChart3 },
    "audio-studio":   { from: "#f43f5e", to: "#e11d48", icon: Volume2 },
    "content-studio": { from: "#0ea5e9", to: "#0284c7", icon: FileText },
    "calculators":    { from: "#f59e0b", to: "#d97706", icon: Calculator },
    "invoice-studio": { from: "#10b981", to: "#059669", icon: FileSpreadsheet },
    "design-studio":  { from: "#8b5cf6", to: "#7c3aed", icon: Palette },
    "batch-image":    { from: "#ec4899", to: "#db2777", icon: Image },
    "dev-playground": { from: "#64748b", to: "#475569", icon: Code },
    "url-encode":     { from: "#22c55e", to: "#10b981", icon: Globe },
    "image-base64":   { from: "#3b82f6", to: "#8b5cf6", icon: ImageIcon },
    "png-to-svg":     { from: "#3b82f6", to: "#06b6d4", icon: PenTool },
    "ip-radix":       { from: "#3b82f6", to: "#06b6d4", icon: Wifi },
    "byte-converter": { from: "#22c55e", to: "#10b981", icon: ArrowLeftRight },

    // === Generators ===
    "sum":              { from: "#ec4899", to: "#a855f7", icon: Calculator },
    "cron":             { from: "#ec4899", to: "#db2777", icon: Timer },
    "regex":            { from: "#ec4899", to: "#a855f7", icon: Code },
    "regex-vis":        { from: "#ec4899", to: "#c026d3", icon: Eye },
    "mermaid":          { from: "#ec4899", to: "#a855f7", icon: GitCompare },
    "svg-editor":       { from: "#ec4899", to: "#c026d3", icon: PenTool },
    "qrcode":           { from: "#8b5cf6", to: "#7c3aed", icon: QrCode },
    "lorem-ipsum":      { from: "#ec4899", to: "#db2777", icon: TextCursorInput },
    "random-string":    { from: "#ec4899", to: "#a855f7", icon: Shuffle },
    "random-group":     { from: "#ec4899", to: "#c026d3", icon: Dice1 },
    "uuid":             { from: "#8b5cf6", to: "#7c3aed", icon: Fingerprint },
    "image-to-pixel":   { from: "#3b82f6", to: "#06b6d4", icon: Grid3X3 },
    "password-generator":{from:"#ef4444",to:"#dc2626",icon:Shield},

    // === Text Tools ===
    "case-converter":      { from: "#f97316", to: "#ea580c", icon: CaseUpper },
    "text-formatter":      { from: "#f97316", to: "#eab308", icon: AlignLeft },
    "diff":                { from: "#ef4444", to: "#dc2626", icon: FileDiff },
    "unicode":             { from: "#8b5cf6", to: "#7c3aed", icon: Hash },
    "string-reverse":      { from: "#f97316", to: "#ea580c", icon: FlipHorizontal },
    "string-statistic":    { from: "#3b82f6", to: "#06b6d4", icon: BarChart3 },
    "slug-generator":      { from: "#22c55e", to: "#10b981", icon: AtSign },
    "rot13":               { from: "#f97316", to: "#ea580c", icon: Shuffle },
    "string-randomize-case":{from:"#f59e0b",to:"#d97706",icon:Shuffle},
    "quote":               { from: "#f59e0b", to: "#eab308", icon: QuoteIcon },
    "censor":              { from: "#ef4444", to: "#dc2626", icon: MinusCircle },
    "palindrome":          { from: "#8b5cf6", to: "#7c3aed", icon: RefreshCw },
    "tts":                 { from: "#ec4899", to: "#a855f7", icon: Volume2 },
    "remove-duplicate-lines":{from:"#ef4444",to:"#dc2626",icon:MinusCircle},
    "string-rotate":       { from: "#f97316", to: "#ea580c", icon: RefreshCw },
    "string-split":        { from: "#22c55e", to: "#10b981", icon: Split },
    "string-join":         { from: "#22c55e", to: "#10b981", icon: WrapText },
    "string-repeat":       { from: "#f59e0b", to: "#eab308", icon: Repeat },
    "text-replacer":       { from: "#f97316", to: "#ea580c", icon: Type },
    "morse-code":         { from: "#8b5cf6", to: "#7c3aed", icon: Radio },
    "extract-substring":   { from: "#f97316", to: "#ea580c", icon: Scissors },
    "hidden-character-detector":{from:"#8b5cf6",to:"#7c3aed",icon:Eye},
    "check-leap-years":    { from: "#3b82f6", to: "#06b6d4", icon: CalendarDays },
    "convert-days-to-hours":{from:"#22c55e",to:"#10b981",icon:Calculator},
    "convert-hours-to-days":{from:"#22c55e",to:"#10b981",icon:Calculator},
    "convert-seconds-to-time":{from:"#22c55e",to:"#10b981",icon:Clock4},
    "convert-time-to-seconds":{from:"#22c55e",to:"#10b981",icon:Clock4},
    "convert-time-to-decimal":{from:"#f59e0b",to:"#eab308",icon:Calculator},
    "convert-unix-to-date":{from:"#3b82f6",to:"#06b6d4",icon:CalendarDays},
    "string-uppercase":   { from: "#f97316", to: "#ea580c", icon: CaseUpper },
    "randomize-case":     { from: "#f59e0b", to: "#d97706", icon: Shuffle },
    "string-truncate":    { from: "#ef4444", to: "#dc2626", icon: Scissors },

    // === Image Tools (每个工具独立图标!) ===
    "image-resize":            { from: "#3b82f6", to: "#06b6d4", icon: ZoomIn },
    "image-crop":              { from: "#3b82f6", to: "#06b6d4", icon: Crop },
    "image-change-opacity":     { from: "#8b5cf6", to: "#a855f7", icon: Droplets },
    "image-create-transparent": { from: "#ec4899", to: "#c026d3", icon: Wand2 },
    "image-split":             { from: "#3b82f6", to: "#06b6d4", icon: Split },
    "image-compress":          { from: "#3b82f6", to: "#8b5cf6", icon: Minus },
    "image-convert":           { from: "#3b82f6", to: "#06b6d4", icon: ArrowRightLeft },
    "image-rotate":            { from: "#3b82f6", to: "#06b6d4", icon: RotateCw },
    "image-color-palette":     { from: "#ec4899", to: "#a855f7", icon: ColorPalette },
    "image-favicon":           { from: "#3b82f6", to: "#06b6d4", icon: Fingerprint },
    "image-strip-metadata":    { from: "#ef4444", to: "#dc2626", icon: LockOpen },
    "image-info":              { from: "#3b82f6", to: "#06b6d4", icon: Info },
    "image-border":            { from: "#3b82f6", to: "#06b6d4", icon: Frame },
    "image-watermark":         { from: "#3b82f6", to: "#8b5cf6", icon: Stamp },
    "image-color-adjust":      { from: "#ec4899", to: "#a855f7", icon: Contrast },
    "id-photo":                { from: "#3b82f6", to: "#06b6d4", icon: User },
    "image-passport-photo":    { from: "#3b82f6", to: "#06b6d4", icon: Camera },
    "image-generate-memes":    { from: "#ec4899", to: "#a855f7", icon: Sparkles },
    "image-beautify-screenshots":{from:"#3b82f6",to:"#06b6d4",icon:Wand2},
    "find-duplicates":         { from: "#3b82f6", to: "#8b5cf6", icon: Grid3X3 },
    "file-viewer":             { from: "#6366f1", to: "#8b5cf6", icon: FileText },
    "file-toolbox":            { from: "#475569", to: "#1e293b", icon: FolderOpen },
    "create-gif":              { from: "#ec4899", to: "#a855f7", icon: Play },
    "video-studio":            { from: "#a855f7", to: "#7c3aed", icon: Film },
    "handwriting-animation":   { from: "#ec4899", to: "#a855f7", icon: Pencil },
    "html-visual-editor":      { from: "#f97316", to: "#ea580c", icon: CodeXml },

    // === Time Tools ===
    "unix-to-date":        { from: "#3b82f6", to: "#06b6d4", icon: CalendarDays },
    "discord-timestamp":   { from: "#8b5cf6", to: "#7c3aed", icon: Clock4 },
    "seconds-to-time":     { from: "#22c55e", to: "#10b981", icon: Clock4 },
    "time-between-dates":  { from: "#3b82f6", to: "#06b6d4", icon: CalendarRange },
    "cron-parser":         { from: "#ec4899", to: "#a855f7", icon: Timer },
    "leap-year":           { from: "#3b82f6", to: "#06b6d4", icon: CalendarDays },

    // === Line Tools ===
    "shuffle-lines":       { from: "#ec4899", to: "#a855f7", icon: Shuffle },
    "sort-lines":          { from: "#22c55e", to: "#10b981", icon: SortAsc },
    "unique-lines":        { from: "#22c55e", to: "#10b981", icon: CheckSquare },
    "csv-to-json":         { from: "#22c55e", to: "#10b981", icon: FileSpreadsheet },
    "json-to-csv":         { from: "#22c55e", to: "#10b981", icon: Table },
    "days-to-hours":       { from: "#22c55e", to: "#10b981", icon: Calculator },
    "hours-to-days":       { from: "#22c55e", to: "#10b981", icon: Calculator },
    "time-to-seconds":     { from: "#22c55e", to: "#10b981", icon: Clock4 },
    "truncate-time":       { from: "#f59e0b", to: "#eab308", icon: Clock4 },
    "duplicate-lines":     { from: "#ef4444", to: "#dc2626", icon: Copy },
    "find-popular":        { from: "#ec4899", to: "#a855f7", icon: TrendingUp },
    "reverse-lines":       { from: "#f97316", to: "#ea580c", icon: FlipHorizontal },
    "rotate-lines":        { from: "#f97316", to: "#ea580c", icon: RefreshCw },
    "wrap-lines":          { from: "#22c55e", to: "#10b981", icon: WrapText },
    "xml-beautifier":      { from: "#f97316", to: "#ea580c", icon: CodeXml },
    "xml-validator":       { from: "#f97316", to: "#ef4444", icon: CheckSquare },
    "escape-json":         { from: "#f59e0b", to: "#eab308", icon: Braces },
    "csv-to-xml":          { from: "#22c55e", to: "#10b981", icon: FileCode },
    "truncate-lines":      { from: "#ef4444", to: "#dc2626", icon: Scissors },
    "unwrap-lines":        { from: "#f97316", to: "#ea580c", icon: MinusCircle },
    "csv-to-yaml":         { from: "#22c55e", to: "#10b981", icon: FileText },
    "tsv-to-json":         { from: "#22c55e", to: "#10b981", icon: FileSpreadsheet },
    "transpose-csv":       { from: "#22c55e", to: "#10b981", icon: ArrowDownUp },
    "json-to-xml":         { from: "#f97316", to: "#ea580c", icon: FileCode },
    "sort-json":           { from: "#22c55e", to: "#10b981", icon: SortAsc },
    "stringify-json":      { from: "#f59e0b", to: "#eab308", icon: Braces },
    "find-incomplete-csv": { from: "#ef4444", to: "#dc2626", icon: AlertTriangle },
    "insert-csv-column":   { from: "#22c55e", to: "#10b981", icon: PlusCircle },
    "swap-csv-columns":    { from: "#f97316", to: "#ea580c", icon: ArrowLeftRight },
    "csv-rows-to-columns": { from: "#22c55e", to: "#10b981", icon: Grid3X3 },
    "group-lines":         { from: "#22c55e", to: "#10b981", icon: Layers },
    "text-compare":        { from: "#ef4444", to: "#dc2626", icon: FileDiff },
    "arithmetic-sequence": { from: "#22c55e", to: "#10b981", icon: Calculator },
    "random-number-generator":{from:"#ec4899",to:"#a855f7",icon:Dice1},

    // === Network ===
    "ip-calc":             { from: "#3b82f6", to: "#06b6d4", icon: Calculator },
    "random-port-generator":{from:"#22c55e",to:"#10b981",icon:Radio},
    "user-agent":          { from: "#6366f1", to: "#8b5cf6", icon: Monitor },

    // === Utility ===
    "coin-flip":           { from: "#ec4899", to: "#a855f7", icon: Dice1 },
    "counter":             { from: "#22c55e", to: "#10b981", icon: Hash },
    "countdown":           { from: "#ef4444", to: "#dc2626", icon: AlarmClock },
    "stopwatch":           { from: "#22c55e", to: "#10b981", icon: Timer },
    "pomodoro":            { from: "#ef4444", to: "#dc2626", icon: Timer },
    "wheel":               { from: "#ec4899", to: "#a855f7", icon: Gamepad2 },
    "scoreboard":          { from: "#f59e0b", to: "#eab308", icon: Trophy },
    "keyboard":            { from: "#6366f1", to: "#8b5cf6", icon: Keyboard },

    // PDF
    "pdf-tools":           { from: "#ef4444", to: "#f97316", icon: FileText },
    "pdf-workbench":       { from: "#dc2626", to: "#ea580c", icon: FileText },
  };

  function getToolStyle(toolId: string, category?: string): ToolStyle {
    // 手工表优先（个别工具需要点名），其余按「分类色系 + slug 关键词」生成，
    // 覆盖 toolMeta 全量 —— 改造前 446 个工具共用同一个紫色 Cpu 图标。
    return toolStyleOf(toolId, category, TOOL_STYLE_MAP as Record<string, ToolStyle>);
  }

  /**
   * 意图索引 —— 594 个工具一次性建好（slug/标题/关键词/描述四层词面）。
   *
   * 旧实现只有 `includes` 子串匹配：用户搜 "heic"、"脱敏"、"pixelate" 这类
   * 只出现在关键词里的说法时，结果页给的是空的。现在两条路并存 ——
   * 子串命中（用户输入的就是工具名片段，最直觉）∪ 词面匹配（同义词、词序、
   * 格式对如 "png to webp"），并让词面匹配的分数参与排序。
   */
  const intentIndex = useMemo(
    () =>
      buildIntentIndex(
        toolDirs
          .filter((dirName) => Boolean(slimTools[dirName]))
          .map((dirName) => {
            const meta = slimTools[dirName];
            return {
              id: dirName,
              title: meta.title,
              desc: meta.desc,
              keywords: meta.kw ? [meta.kw] : [],
            };
          })
      ),
    [toolDirs, slimTools]
  );

  const filtered = useMemo(() => {
    const pinned = ["pdf-tools", "file-viewer", ...imageToolIds];
    const query = search.trim();
    const scores = new Map<string, number>();
    if (query) {
      for (const hit of matchTools(query, intentIndex, 80)) scores.set(hit.id, hit.score);
    }
    return toolDirs
      .filter((dirName) => {
        const meta = slimTools[dirName];
        if (!meta) return false;

        const matchesSearch =
          !query ||
          scores.has(dirName) ||
          meta.title.toLowerCase().includes(query.toLowerCase()) ||
          meta.desc.toLowerCase().includes(query.toLowerCase()) ||
          dirName.toLowerCase().includes(query.toLowerCase()) ||
          (meta.kw ?? "").toLowerCase().includes(query.toLowerCase());

        const matchesCategory =
          !activeCategory || meta.category === activeCategory;

        const matchesFavorite = !showFavoritesOnly || isFavorited(dirName);

        const matchesInputType =
          !activeInputType ||
          getInputTypes(dirName, meta.category).includes(activeInputType);

        const matchesLocal = !localOnly || isLocalTool(dirName, meta.external);

        return matchesSearch && matchesCategory && matchesFavorite && matchesInputType && matchesLocal;
      })
      .sort((a, b) => {
        // Favorited items always on top
        const aFav = isFavorited(a);
        const bFav = isFavorited(b);
        if (aFav && !bFav) return -1;
        if (!aFav && bFav) return 1;

        // 搜索态下先按意图分数排，其余排序规则只做同分内的稳定次序。
        if (query) {
          const as = scores.get(a) ?? 0;
          const bs = scores.get(b) ?? 0;
          if (as !== bs) return bs - as;
        }

        if (sortMode === "A–Z") return a.localeCompare(b);
        if (sortMode === "Recently used") {
          const ai = recent.indexOf(a);
          const bi = recent.indexOf(b);
          if (ai !== -1 && bi !== -1) return ai - bi;
          if (ai !== -1) return -1;
          if (bi !== -1) return 1;
        }
        if (sortMode === "Popular") {
          const am = slimTools[a]?.stars || 0;
          const bm = slimTools[b]?.stars || 0;
          if (am !== bm) return bm - am;
        }

        // Recommended: 保留原 pinned 顺序
        const aIdx = pinned.indexOf(a);
        const bIdx = pinned.indexOf(b);
        if (aIdx !== -1 && bIdx !== -1) return aIdx - bIdx;
        if (aIdx !== -1) return -1;
        if (bIdx !== -1) return 1;
        return a.localeCompare(b);
      });
  }, [toolDirs, intentIndex, search, activeCategory, showFavoritesOnly, activeInputType, localOnly, isFavorited, sortMode, recent]);

  const INITIAL_GRID = 96;
  // 有检索或筛选时直接给全量：用户已经表达了明确意图，不该再让他多点一次。
  const isFiltering =
    Boolean(search) || Boolean(activeCategory) || showFavoritesOnly || Boolean(activeInputType) || localOnly;
  // B2（2027-01-02）：搜索事件（q + 结果数）；results=0 的 q 是 B5「需求→供给」选题信号
  const lastSearchKey = useRef("");
  useEffect(() => {
    const q = search.trim();
    if (q.length < 2) return;
    const key = q.toLowerCase() + "|" + filtered.length;
    if (lastSearchKey.current === key) return;
    const t = setTimeout(() => {
      lastSearchKey.current = key;
      trackClientEvent("search", { props: { q, results: filtered.length, src: "tools" } });
    }, 700);
    return () => clearTimeout(t);
  }, [search, filtered.length]);

  const visible = showAll || isFiltering ? filtered : filtered.slice(0, INITIAL_GRID);

  const categoryCounts: Record<string, number> = {};
  const inputTypeCounts: Partial<Record<InputType, number>> = {};
  let localToolsCount = 0;
  for (const dirName of toolDirs) {
    const meta = slimTools[dirName];
    if (meta) {
      categoryCounts[meta.category] =
        (categoryCounts[meta.category] || 0) + 1;
      getInputTypes(dirName, meta.category).forEach((type) => {
        inputTypeCounts[type] = (inputTypeCounts[type] || 0) + 1;
      });
      if (isLocalTool(dirName, meta.external)) localToolsCount += 1;
    }
  }

  return (
    <div>
      {/* Page Header */}
      <section className="border-b bg-muted/30 py-7">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-3xl">
            <Badge variant="secondary" className="mb-2">
              🛠️ Tools
            </Badge>
            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
              Free Online Tools
            </h1>
            <p className="mt-2 text-base text-muted-foreground">
              {toolDirs.length}+ free online tools, no download required — works in your browser.
            </p>
          </div>
        </div>
      </section>

      {/* 继续上次：最近打开过的工具（只存 id，不存文件） */}
      {recent.length > 0 && (
        <section className="border-b bg-background">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8">
            <div className="mx-auto flex max-w-6xl items-center gap-2 overflow-x-auto py-2.5 text-sm">
              <Clock className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              <span className="shrink-0 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Continue where you left off
              </span>
              {recent.slice(0, 6).map((id) => {
                const meta = slimTools[id];
                if (!meta) return null;
                return (
                  <Link
                    key={id}
                    href={`/tools/${id}`}
                    className="shrink-0 rounded-full border bg-card px-3 py-1 text-xs font-medium transition-colors hover:border-primary/40 hover:bg-muted/50"
                  >
                    {meta.title}
                  </Link>
                );
              })}
              <Link href="/recent" className="shrink-0 text-xs text-primary hover:underline">
                See all →
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* Search + Filter */}
      <section className="py-8 border-b">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-6xl">
            {/* Search bar */}
            <div className="relative mb-6">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search tools..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-10 h-11 text-base"
              />
              {search && (
                <button
                  onClick={() => setSearch("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            {/* Category filter */}
            <div className="flex flex-wrap gap-2">
              <Button
                variant={
                  activeCategory === null && !showFavoritesOnly
                    ? "default"
                    : "outline"
                }
                size="sm"
                onClick={() => {
                  setActiveCategory(null);
                  setShowFavoritesOnly(false);
                }}
                className="rounded-full"
              >
                All ({toolDirs.length})
              </Button>
              <Button
                variant={showFavoritesOnly ? "default" : "outline"}
                size="sm"
                onClick={() => {
                  setShowFavoritesOnly(!showFavoritesOnly);
                  setActiveCategory(null);
                }}
                className="rounded-full"
              >
                <Star
                  className={cn(
                    "mr-1 h-3.5 w-3.5",
                    showFavoritesOnly
                      ? "fill-current"
                      : "fill-transparent"
                  )}
                />
                Favorites ({favorites.size})
              </Button>
              {CATEGORY_LIST.map(({ key, label }) => {
                const count = categoryCounts[label] || 0;
                if (count === 0) return null;
                return (
                  <Button
                    key={key}
                    variant={activeCategory === label ? "default" : "outline"}
                    size="sm"
                    onClick={() => {
                      setActiveCategory(
                        activeCategory === label ? null : label
                      );
                      setShowFavoritesOnly(false);
                    }}
                    className="rounded-full"
                  >
                    {label} ({count})
                  </Button>
                );
              })}
            </div>

            {/* Works-with chips — 按输入类型跨分类筛选（JellyKit 核心 IA） */}
            <div className="mt-4 flex flex-wrap items-center gap-2 border-t pt-4">
              <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Works with:
              </span>
              <Button
                variant={activeInputType === null ? "default" : "outline"}
                size="sm"
                onClick={() => setActiveInputType(null)}
                className="rounded-full"
              >
                All
              </Button>
              {INPUT_TYPES.map((type) => {
                const count = inputTypeCounts[type] || 0;
                if (count === 0) return null;
                return (
                  <Button
                    key={type}
                    variant={activeInputType === type ? "default" : "outline"}
                    size="sm"
                    onClick={() => setActiveInputType(activeInputType === type ? null : type)}
                    className="rounded-full"
                  >
                    {type} ({count})
                  </Button>
                );
              })}
            </div>

            {/* Privacy chip — "Runs locally" filter (local-first trust signal).
                Wording is deliberately factual: the transform runs in your browser.
                Does NOT claim offline cold-start (only pdf subsite has a real SW). */}
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Privacy:
              </span>
              <Button
                variant={localOnly ? "default" : "outline"}
                size="sm"
                onClick={() => setLocalOnly(!localOnly)}
                className="rounded-full"
                title="Tools whose transform runs in your browser — your file is not uploaded to a Craftisle server"
              >
                <Shield className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                Runs locally ({localToolsCount})
              </Button>
            </div>

            {/* Sort 四档（对齐 JellyKit：Recommended / Popular / Recently used / A–Z） */}
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Sort:
              </span>
              {(["Recommended", "Popular", "Recently used", "A–Z"] as SortMode[]).map((mode) => (
                <Button
                  key={mode}
                  variant={sortMode === mode ? "default" : "outline"}
                  size="sm"
                  onClick={() => setSortMode(mode)}
                  className="rounded-full"
                >
                  {mode}
                </Button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Tools Grid */}
      <section className="py-8">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mb-8">
            <h2 className="text-2xl font-bold">
              {activeCategory || "All Tools"} ({filtered.length})
            </h2>
            {search && (
              <p className="mt-1 text-sm text-muted-foreground">
                Search results for: &quot;{search}&quot;
              </p>
            )}
          </div>

          {filtered.length === 0 ? (
            <div className="rounded-2xl border border-dashed px-6 py-12 text-center">
              <p className="text-base font-medium text-foreground">
                {search ? <>No tools match “{search}”.</> : "No tools match these filters."}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                Try a simpler phrase, or jump straight to one of these common tasks:
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                {["Compress image", "JSON formatter", "Base64", "QR code", "Convert image", "Regex"].map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => {
                      setSearch(term);
                      setActiveCategory(null);
                      setShowFavoritesOnly(false);
                    }}
                    className="rounded-full border bg-card px-3 py-1.5 text-sm font-medium transition-colors hover:border-primary/40 hover:bg-muted/50"
                  >
                    {term}
                  </button>
                ))}
              </div>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-4 text-sm">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setSearch("");
                    setActiveCategory(null);
                    setShowFavoritesOnly(false);
                    setActiveInputType(null);
                    setLocalOnly(false);
                  }}
                >
                  Clear search &amp; filters
                </Button>
                <Link
                  href={`/contact?topic=tool-request&tool=${encodeURIComponent(search || "")}`}
                  className="font-medium text-primary hover:underline"
                >
                  Tell us what tool you need →
                </Link>
              </div>
              {search && (
                <div className="mx-auto mt-5 max-w-xl">
                  <RequestToolForm source="tools" prefill={search} compact />
                </div>
              )}
            </div>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {visible.map((dirName) => {
                const meta = slimTools[dirName];
                if (!meta) return null;
                const grad = getToolStyle(dirName, meta.category);
                const ToolIcon = grad.icon;

                return (
                  <GlassCard
                    key={dirName}
                    gradientFrom={grad.from}
                    gradientTo={grad.to}
                    className="flex flex-col transition-all duration-500 ease-out hover:-translate-y-1 hover:shadow-xl"
                  >
                    <GlassCardHeader>
                      {/* 图标行 */}
                      <div className="flex items-start justify-between">
                        {/* 渐变图标圆球 */}
                        <div
                          className="flex h-11 w-11 items-center justify-center rounded-xl shadow-md ring-1 ring-black/[0.04] transition-all duration-300 group-hover:scale-110"
                          style={{
                            background: `linear-gradient(135deg, ${grad.from}, ${grad.to})`,
                          }}
                        >
                          <ToolIcon
                            className="h-5 w-5 text-white"
                          />
                        </div>

                        {/* Badge + Star */}
                        <div className="flex items-center gap-1.5">
                          {meta.badge && (
                            <span className="rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 px-2 py-0.5 text-[10px] font-bold text-white shadow-sm">
                              {meta.badge}
                            </span>
                          )}
                          <StarButton
                            isActive={isFavorited(dirName)}
                            onClick={() => toggle(dirName)}
                          />
                        </div>
                      </div>

                      {/* 标题 */}
                      <GlassCardTitle className="mt-4 text-base leading-tight">
                        {meta.title}
                      </GlassCardTitle>

                      {/* 描述 */}
                      <GlassCardDescription className="mt-1.5 line-clamp-2">
                        {meta.desc}
                      </GlassCardDescription>

                      {/* 分类标签 */}
                      <div className="mt-2.5 inline-flex self-start">
                        <span
                          className="rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition-colors"
                          style={{
                            borderColor: `${grad.from}30`,
                            color: `${grad.from}`,
                            background: `${grad.from}08`,
                          }}
                        >
                          {meta.category}
                        </span>
                      </div>
                    </GlassCardHeader>

                    <GlassCardContent className="mt-auto pt-4">
                      {meta.external && meta.url ? (
                        <a href={meta.url} target="_blank" rel="noopener noreferrer">
                          <Button
                            className="w-full rounded-lg font-semibold text-white shadow-md transition-all hover:shadow-lg hover:brightness-110 active:scale-[0.98]"
                            size="sm"
                            style={{
                              background: `linear-gradient(135deg, ${grad.from}, ${grad.to})`,
                            }}
                          >
                            Open Tool
                            <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
                          </Button>
                        </a>
                      ) : (
                        <Link href={`/tools/${dirName}`}>
                          <Button
                            className="w-full rounded-lg font-semibold text-white shadow-md transition-all hover:shadow-lg hover:brightness-110 active:scale-[0.98]"
                            size="sm"
                            style={{
                              background: `linear-gradient(135deg, ${grad.from}, ${grad.to})`,
                            }}
                          >
                            Open Tool
                            <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
                          </Button>
                        </Link>
                      )}
                    </GlassCardContent>
                  </GlassCard>
                );
              })}
            </div>
          )}

          {/* 首屏只渲染 INITIAL_GRID 张卡；这里给出显式展开入口，避免用户以为只有这些 */}
          {!isFiltering && !showAll && filtered.length > INITIAL_GRID && (
            <div className="mt-10 text-center">
              <Button
                variant="outline"
                size="lg"
                className="rounded-xl px-6 font-semibold"
                onClick={() => setShowAll(true)}
              >
                Show all {filtered.length} tools
                <ArrowDownUp className="ml-2 h-4 w-4" />
              </Button>
              <p className="mt-3 text-xs text-muted-foreground">
                Showing {INITIAL_GRID} of {filtered.length} — or{" "}
                <Link href="/categories/utility" className="text-primary underline underline-offset-2">
                  browse by category
                </Link>{" "}
                to narrow it down.
              </p>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
