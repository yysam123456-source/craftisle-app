/**
 * CUE sheets: one audio file, many tracks.
 *
 * The format is line-oriented and old enough that half the files in the wild
 * use a different keyword case, so parsing is deliberately forgiving.
 */

export type CueTrack = {
  number: number;
  title: string;
  performer: string;
  startSeconds: number;
  endSeconds: number | null;
  index: string;
};

export type CueSheet = {
  title: string;
  performer: string;
  fileName: string;
  tracks: CueTrack[];
  issues: string[];
};

/** mm:ss:ff where ff counts 75ths of a second. */
export function msfToSeconds(text: string): number | null {
  const match = text.trim().match(/^(\d+):(\d{1,2}):(\d{1,2})$/);
  if (!match) return null;
  const minutes = Number(match[1]);
  const seconds = Number(match[2]);
  const frames = Number(match[3]);
  if (seconds > 59 || frames > 74) return null;
  return minutes * 60 + seconds + frames / 75;
}

export function secondsToMsf(seconds: number): string {
  const total = Math.max(0, seconds);
  const minutes = Math.floor(total / 60);
  const rest = total - minutes * 60;
  const whole = Math.floor(rest);
  const frames = Math.round((rest - whole) * 75);
  const carried = frames === 75 ? { seconds: whole + 1, frames: 0 } : { seconds: whole, frames };
  return `${String(minutes).padStart(2, "0")}:${String(carried.seconds % 60).padStart(2, "0")}:${String(carried.frames).padStart(2, "0")}`;
}

function unquote(value: string): string {
  const trimmed = value.trim();
  return trimmed.startsWith('"') && trimmed.endsWith('"') ? trimmed.slice(1, -1) : trimmed;
}

export function parseCue(text: string): CueSheet {
  const sheet: CueSheet = { title: "", performer: "", fileName: "", tracks: [], issues: [] };
  let current: CueTrack | null = null;
  const lines = text.split(/\r?\n/);

  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.startsWith("REM")) continue;
    const [keywordRaw, ...rest] = line.split(/\s+/);
    const keyword = keywordRaw.toUpperCase();
    const value = rest.join(" ");
    switch (keyword) {
      case "FILE":
        sheet.fileName = unquote(line.replace(/^FILE\s+/i, "").replace(/\s+\w+$/, ""));
        break;
      case "TRACK": {
        const number = Number.parseInt(value, 10);
        if (!Number.isFinite(number)) {
          sheet.issues.push(`无法识别 TRACK 行：${line}`);
          break;
        }
        current = { number, title: "", performer: "", startSeconds: 0, endSeconds: null, index: "" };
        sheet.tracks.push(current);
        break;
      }
      case "TITLE":
        if (current) current.title = unquote(value);
        else sheet.title = unquote(value);
        break;
      case "PERFORMER":
        if (current) current.performer = unquote(value);
        else sheet.performer = unquote(value);
        break;
      case "INDEX": {
        const [indexNumber, time] = value.split(/\s+/);
        const seconds = msfToSeconds(time ?? "");
        if (!current) break;
        if (seconds === null) {
          sheet.issues.push(`无法识别 INDEX 时间：${line}`);
          break;
        }
        // INDEX 00 is the gap; INDEX 01 is where the track actually starts.
        current.index = indexNumber ?? "01";
        if (indexNumber === "01" || !current.startSeconds) current.startSeconds = seconds;
        break;
      }
      default:
        break;
    }
  }

  if (!sheet.tracks.length) sheet.issues.push("没有找到任何 TRACK 行，这可能不是 CUE 文件。");
  sheet.tracks.forEach((track, index) => {
    const next = sheet.tracks[index + 1];
    track.endSeconds = next ? next.startSeconds : null;
  });
  for (let index = 1; index < sheet.tracks.length; index += 1) {
    if (sheet.tracks[index].startSeconds < sheet.tracks[index - 1].startSeconds) {
      sheet.issues.push(`第 ${index + 1} 轨的起始时间早于上一轨，顺序可能有问题。`);
    }
  }
  return sheet;
}

export function trackDuration(track: CueTrack, fallback: number | null = null): number {
  const end = track.endSeconds ?? fallback;
  if (end === null) return 0;
  return Math.max(0, end - track.startSeconds);
}

export function cueToCsv(sheet: CueSheet): string {
  const header = "number,title,performer,start,end,seconds";
  const rows = sheet.tracks.map((track) =>
    [track.number, track.title, track.performer, secondsToMsf(track.startSeconds), track.endSeconds === null ? "" : secondsToMsf(track.endSeconds), trackDuration(track).toFixed(2)]
      .map((cell) => (/[",\n]/.test(String(cell)) ? `"${String(cell).replace(/"/g, '""')}"` : String(cell)))
      .join(","),
  );
  return [header, ...rows].join("\n") + "\n";
}
