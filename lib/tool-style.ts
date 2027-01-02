/**
 * 工具视觉系统 —— 渐变 + 图标，覆盖 toolMeta 全量。
 *
 * 背景：改造前只有 154 个工具在 tools-client 的 TOOL_STYLE_MAP 里手工登记，
 * 其余 446 个全部 fallback 到同一个紫色 Cpu 图标，列表页看上去有近 3/4 的工具
 * 长得一模一样；而详情页用的是 toolMeta.icon（emoji），两套视觉互不相干。
 *
 * 这里的做法是「先按分类定色系，再按 slug 关键词定图标」，规则命中即返回，
 * 剩余走分类默认图标 —— 600 个工具都有稳定、可区分的外观，且不需要维护 600 条
 * 手工条目。手工登记（TOOL_STYLE_MAP）仍然优先，用于个别需要点名的工具。
 */
import {
  AlarmClock, ArrowDownUp, ArrowLeftRight, Asterisk, BarChart3, Baseline, Binary, Braces,
  CalendarClock, Calculator, CaseSensitive, CheckSquare, Clock, Code2, Combine, Compass,
  Contrast, Cpu, Crop, Database, Dice1, Download, Eraser, Eye, FileCode, FileDiff, FileJson,
  FileSpreadsheet, FileText, Fingerprint, Frame, Gauge, GitCompare, Globe, Grid3X3, Hash,
  Image as ImageIcon, KeyRound, Keyboard, Languages, Layers, Link2, ListOrdered, Lock,
  type LucideIcon, MapPin, Maximize, Merge, Minimize, Monitor, Network, Palette, Percent,
  Pilcrow, QrCode, Radio, Regex, Repeat, RotateCw, Ruler, Search, Settings2, Shield,
  ShieldCheck, Shuffle, Sigma, SlidersHorizontal, SortAsc, Split, Table, Tags, Terminal,
  Timer, TrendingUp, Type, Unlock, Upload, Wand2, Waypoints, WrapText, Zap,
} from "lucide-react";

export type ToolStyle = { from: string; to: string; icon: LucideIcon };

/** 分类 → 色系。12 个分类各一套，保证同分类内的色相一致、跨分类能一眼区分。 */
const CATEGORY_STYLE: Record<string, { from: string; to: string; icon: LucideIcon }> = {
  "Utilities":            { from: "#6366f1", to: "#8b5cf6", icon: Wand2 },
  "Converters":           { from: "#f97316", to: "#ea580c", icon: ArrowLeftRight },
  "Developer Tools":      { from: "#3b82f6", to: "#06b6d4", icon: Code2 },
  "Image":                { from: "#ec4899", to: "#f43f5e", icon: ImageIcon },
  "Text Tools":           { from: "#64748b", to: "#475569", icon: Type },
  "Generators":           { from: "#10b981", to: "#14b8a6", icon: Zap },
  "Network Tools":        { from: "#0ea5e9", to: "#2563eb", icon: Network },
  "Time Tools":           { from: "#f59e0b", to: "#ea580c", icon: Clock },
  "JSON Tools":           { from: "#22c55e", to: "#16a34a", icon: Braces },
  "Encryption & Hashing": { from: "#ef4444", to: "#dc2626", icon: Lock },
  "Device & Display":     { from: "#a855f7", to: "#7c3aed", icon: Monitor },
  "Formatters":           { from: "#14b8a6", to: "#0d9488", icon: WrapText },
};

/** 未命中任何分类时的兜底（分类名变化时保证不崩）。 */
const FALLBACK: ToolStyle = { from: "#6366f1", to: "#8b5cf6", icon: Cpu };

/**
 * slug 关键词 → 图标。按顺序匹配，先匹配先返回，所以更具体的词要排在前面
 * （例如 "pdf-merge" 要能命中 merge 而不是先命中 pdf）。
 */
const ICON_RULES: Array<[RegExp, LucideIcon]> = [
  // 合并 / 拆分 / 转换方向
  [/merge|combine|concat/i, Merge],
  [/split|separate|chunk/i, Split],
  [/convert|transcode/i, Repeat],
  [/to-(jpg|jpeg|png|webp|avif|heic|gif|svg|ico|bmp)/i, ImageIcon],
  [/rotate|flip|mirror/i, RotateCw],
  [/crop|resize|scale|maximize|minimize/i, Crop],
  [/compress|optimize|minif/i, Minimize],
  [/contrast|grayscale|invert|sepia/i, Contrast],
  [/palette|color|hue|tint/i, Palette],
  [/watermark|erase|remove|strip/i, Eraser],
  [/blur|pixelate|mosaic/i, Eye],
  // 文本
  [/case|uppercase|lowercase|capitalize|title/i, CaseSensitive],
  [/trim|strip-white|whitespace|wrap/i, WrapText],
  [/sort|order|rank/i, SortAsc],
  [/dedup|unique|distinct/i, Tags],
  [/count|word|char|length|frequency/i, BarChart3],
  [/replace|substitut/i, Repeat],
  [/regex|pattern|match/i, Regex],
  [/diff|compare/i, FileDiff],
  [/escape|quote|slash/i, Asterisk],
  [/base(name|line)?\b|slug/i, Baseline],
  [/translate|language|lang\b/i, Languages],
  // 编码 / 加密 / 哈希
  [/hash|md5|sha|bcrypt|checksum|crc/i, Hash],
  [/base64|base32|binary|hex|octal|ascii/i, Binary],
  [/encrypt|decrypt|cipher|aes|des|rsa/i, Lock],
  [/jwt|token|bearer/i, KeyRound],
  [/uuid|guid|random|nonce|generate/i, Shuffle],
  [/password|passphrase|secret/i, ShieldCheck],
  [/fingerprint|signature/i, Fingerprint],
  [/encode|decode|url-?encod/i, Link2],
  // 结构化数据
  [/json|yaml|xml|toml|ini\b/i, FileJson],
  [/csv|tsv|excel|spreadsheet|table/i, FileSpreadsheet],
  [/sql|query|database/i, Database],
  [/schema|validate|lint/i, CheckSquare],
  [/format|pretty|beautif/i, SlidersHorizontal],
  // 时间 / 日期
  [/time|clock|hour|minute|second/i, Clock],
  [/date|day|month|year|age|calendar/i, CalendarClock],
  [/timer|countdown|stopwatch|pomodoro/i, Timer],
  [/alarm|remind/i, AlarmClock],
  [/timestamp|epoch|timezone|utc/i, CalendarClock],
  // 网络 / 设备
  [/ip\b|ipv4|ipv6|subnet|cidr/i, Network],
  [/port|socket|ping|dns|whois/i, Radio],
  [/user-?agent|header|http|curl|request/i, Globe],
  [/qr|barcode/i, QrCode],
  [/keyboard|shortcut/i, Keyboard],
  [/monitor|screen|display|resolution|dpi/i, Monitor],
  [/aspect|ratio|dimension/i, Ruler],
  [/device|viewport/i, Settings2],
  // 文件 / PDF / 媒体
  [/pdf/i, FileText],
  [/docx?|word|markdown|md\b/i, FileText],
  [/image|img|photo|picture/i, ImageIcon],
  [/svg|vector/i, Frame],
  [/font|typograph/i, Type],
  [/download|fetch|grab|save/i, Download],
  [/upload|import/i, Upload],
  [/link|share/i, Link2],
  [/code|script|program|snippet/i, FileCode],
  [/terminal|shell|bash|command/i, Terminal],
  [/unlock|decrypt/i, Unlock],
  // 计算 / 统计
  [/calc|math|plus|minus|multiply|divide/i, Calculator],
  [/percent|ratio|proportion|discount/i, Percent],
  [/sum|total|average|mean|median|stat/i, Sigma],
  [/unit|metric|imperial/i, Ruler],
  [/interest|loan|mortgage|tax|invoice/i, TrendingUp],
  [/grade|gpa|score|benchmark/i, Gauge],
  [/wheel|spin|lottery|coin-?flip|dice/i, Dice1],
  [/game|play/i, Compass],
  // 杂项
  [/counter|tally/i, Hash],
  [/list|queue|enumerate/i, ListOrdered],
  [/grid|matrix|layout/i, Grid3X3],
  [/layer|z-?index|stack/i, Layers],
  [/search|find|filter/i, Search],
  [/check|assert|test/i, CheckSquare],
  [/arrow|swap|exchange/i, ArrowDownUp],
  [/path|route|waypoint/i, Waypoints],
  [/map|geo|location|coordinate/i, MapPin],
  [/git|version|commit|branch/i, GitCompare],
  [/paragraph|line|indent/i, Pilcrow],
  [/width|fullwidth|narrow/i, Maximize],
  [/denoise|clean/i, Eraser],
];

const cache = new Map<string, ToolStyle>();

/**
 * 取一个工具的视觉样式。手工表（若传入）优先，其次 slug 关键词，最后分类色系。
 */
export function toolStyleOf(
  toolId: string,
  category?: string,
  manual?: Record<string, ToolStyle>,
): ToolStyle {
  if (manual && manual[toolId]) return manual[toolId];
  const hit = cache.get(toolId);
  if (hit) return hit;

  const base = (category && CATEGORY_STYLE[category]) || FALLBACK;
  let style: ToolStyle = base;
  for (const [re, icon] of ICON_RULES) {
    if (re.test(toolId)) {
      // 色系跟分类走，只有图标按关键词换 —— 保证同分类视觉统一
      style = { from: base.from, to: base.to, icon };
      break;
    }
  }
  cache.set(toolId, style);
  return style;
}

/** 分类色板，供分类页/标签等处复用。 */
export function categoryPalette(category?: string) {
  return (category && CATEGORY_STYLE[category]) || FALLBACK;
}
