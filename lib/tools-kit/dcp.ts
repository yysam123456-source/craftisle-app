/**
 * DCP sanity checks: ASSETMAP, CPL and PKL as plain XML, read with a tag
 * scanner rather than a DOM so the same code runs in a test.
 *
 * This does not validate MXF essence. It checks the things that actually stop a
 * screening: a missing asset, an id that is not in the map, an edit rate that
 * does not divide cleanly, a CPL with no picture.
 */

export type DcpAsset = { id: string; path: string; type: string };
export type DcpReel = { id: string; picture: string; sound: string; duration: number };
export type DcpIssue = { level: "error" | "warn" | "info"; message: string };
export type DcpReport = {
  title: string;
  contentKind: string;
  editRate: string;
  editRateValue: number;
  durationFrames: number;
  durationSeconds: number;
  reels: DcpReel[];
  assets: DcpAsset[];
  issues: DcpIssue[];
  pklPresent: boolean;
};

function tagText(xml: string, tag: string): string[] {
  const values: string[] = [];
  const pattern = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, "g");
  let match = pattern.exec(xml);
  while (match) {
    values.push(match[1].trim());
    match = pattern.exec(xml);
  }
  return values;
}

function tagTextNested(xml: string, container: string, tag: string): string[] {
  const blocks = tagText(xml, container);
  const values: string[] = [];
  for (const block of blocks) values.push(...tagText(block, tag));
  return values;
}

export function parseEditRate(text: string): number {
  const trimmed = text.trim();
  const match = trimmed.match(/^(\d+(?:\.\d+)?)\s+(\d+(?:\.\d+)?)$/);
  if (match) {
    const numerator = Number(match[1]);
    const denominator = Number(match[2]);
    return denominator ? numerator / denominator : 0;
  }
  const single = Number(trimmed);
  return Number.isFinite(single) ? single : 0;
}

export function parseAssetMap(xml: string): DcpAsset[] {
  const assets: DcpAsset[] = [];
  const blocks = tagText(xml, "Asset");
  for (const block of blocks) {
    const id = tagText(block, "Id")[0] ?? "";
    const path = tagText(block, "Path")[0] ?? "";
    const type = tagText(block, "Type")[0] ?? "";
    if (id) assets.push({ id, path: path.replace(/^\.\//, ""), type });
  }
  return assets;
}

export function parseCpl(xml: string): { title: string; contentKind: string; editRate: string; durationFrames: number; reels: DcpReel[] } {
  const title = tagText(xml, "ContentTitleText")[0] ?? "";
  const contentKind = tagText(xml, "ContentKind")[0] ?? "";
  const editRate = tagText(xml, "EditRate")[0] ?? "";
  const durationFrames = Number(tagText(xml, "IntrinsicDuration")[0] ?? 0) || 0;
  const reels: DcpReel[] = [];
  const reelBlocks = tagText(xml, "Reel");
  for (const block of reelBlocks) {
    const picture = tagTextNested(block, "MainPicture", "TrackFileId")[0] ?? "";
    const sound = tagTextNested(block, "MainSound", "TrackFileId")[0] ?? "";
    const duration = Number(tagTextNested(block, "MainPicture", "Duration")[0] ?? 0) || 0;
    reels.push({ id: tagText(block, "Id")[0] ?? "", picture, sound, duration });
  }
  return { title, contentKind, editRate, durationFrames, reels };
}

export function inspectDcp(input: { assetmap?: string; cpl?: string; pkl?: string }): DcpReport {
  const issues: DcpIssue[] = [];
  const assets = input.assetmap ? parseAssetMap(input.assetmap) : [];
  const cpl = input.cpl ? parseCpl(input.cpl) : null;
  const editRateValue = parseEditRate(cpl?.editRate ?? "");
  const durationFrames = cpl?.durationFrames ?? 0;
  const durationSeconds = editRateValue > 0 ? durationFrames / editRateValue : 0;

  if (!input.assetmap) issues.push({ level: "error", message: "缺少 ASSETMAP，这不是完整 DCP 包。" });
  if (!cpl) issues.push({ level: "error", message: "缺少 CPL（Composition Playlist）。" });
  if (input.assetmap && !assets.length) issues.push({ level: "error", message: "ASSETMAP 里没有解析到任何 Asset 节点。" });
  if (cpl && !cpl.reels.length) issues.push({ level: "error", message: "CPL 没有 Reel，播放器会直接拒绝。" });

  const known = new Set(assets.map((asset) => asset.id));
  for (const reel of cpl?.reels ?? []) {
    if (!reel.picture) issues.push({ level: "error", message: `Reel ${reel.id.slice(0, 8)} 没有 MainPicture。` });
    if (!reel.sound) issues.push({ level: "warn", message: `Reel ${reel.id.slice(0, 8)} 没有 MainSound，将是无声音轨。` });
    if (assets.length && reel.picture && !known.has(reel.picture)) {
      issues.push({ level: "error", message: `MainPicture 的 TrackFileId 不在 ASSETMAP 中：${reel.picture.slice(0, 8)}…` });
    }
    if (assets.length && reel.sound && !known.has(reel.sound)) {
      issues.push({ level: "error", message: `MainSound 的 TrackFileId 不在 ASSETMAP 中：${reel.sound.slice(0, 8)}…（${reel.sound}）` });
    }
  }

  if (editRateValue) {
    const common = [24, 25, 30, 48, 50, 60];
    if (!common.some((rate) => Math.abs(rate - editRateValue) < 1e-6)) {
      issues.push({ level: "warn", message: `编辑率 ${cpl?.editRate} 不常见，常见值是 24/25/30/48/50/60。` });
    }
  } else if (cpl) {
    issues.push({ level: "warn", message: "读不到 EditRate，无法换算时长。" });
  }

  for (const asset of assets) {
    const name = asset.path.split("/").pop() ?? "";
    if (name && !/\.(mxf|xml)$/i.test(name)) {
      issues.push({ level: "info", message: `资产 ${name} 不是 mxf/xml，可能只是目录项。` });
    }
  }
  if (cpl && !cpl.contentKind) issues.push({ level: "warn", message: "CPL 没有 ContentKind，老设备可能不认。" });

  const pictureAssets = assets.filter((asset) => asset.type.startsWith("application/mxf"));
  if (assets.length && !pictureAssets.length) issues.push({ level: "warn", message: "ASSETMAP 里没有 MXF 资产，包可能只剩元数据。" });

  return {
    title: cpl?.title ?? "",
    contentKind: cpl?.contentKind ?? "",
    editRate: cpl?.editRate ?? "",
    editRateValue,
    durationFrames,
    durationSeconds,
    reels: cpl?.reels ?? [],
    assets,
    issues,
    pklPresent: Boolean(input.pkl),
  };
}

/** Pick the right files out of a folder drop by name. */
export function classifyDcpFiles(names: string[]): { assetmap?: string; cpl?: string; pkl?: string } {
  const result: { assetmap?: string; cpl?: string; pkl?: string } = {};
  for (const name of names) {
    const base = name.split("/").pop() ?? name;
    if (/^ASSETMAP/i.test(base)) result.assetmap = name;
    else if (/^PKL/i.test(base)) result.pkl = name;
    else if (result.cpl === undefined && /\.xml$/i.test(base)) result.cpl = name;
  }
  return result;
}
