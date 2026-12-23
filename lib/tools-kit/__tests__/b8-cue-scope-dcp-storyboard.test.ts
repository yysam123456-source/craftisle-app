import { describe, expect, it } from "vitest";
import { cueToCsv, msfToSeconds, parseCue, secondsToMsf, trackDuration } from "../cue-sheet";
import { analyzeRgba, pixelateRgba } from "../video-scope";
import { classifyDcpFiles, inspectDcp, parseEditRate } from "../dcp";
import { parseStoryboardText, planStoryboard, wrapCaption } from "../storyboard";

const CUE = `REM generated
PERFORMER "Craftisle"
TITLE "Live Set"
FILE "live.flac" WAVE
  TRACK 01 AUDIO
    TITLE "Intro"
    PERFORMER "Artist"
    INDEX 01 00:00:00
  TRACK 02 AUDIO
    TITLE "Main"
    INDEX 00 03:12:00
    INDEX 01 03:15:30
  TRACK 03 AUDIO
    TITLE "Outro"
    INDEX 01 07:00:00
`;

describe("cue sheet", () => {
  it("converts msf", () => {
    expect(msfToSeconds("03:15:30")).toBeCloseTo(195.4, 6);
    expect(msfToSeconds("99:99:99")).toBeNull();
    expect(secondsToMsf(195.4)).toBe("03:15:30");
  });

  it("parses tracks and derives ends", () => {
    const sheet = parseCue(CUE);
    expect(sheet.title).toBe("Live Set");
    expect(sheet.fileName).toBe("live.flac");
    expect(sheet.tracks).toHaveLength(3);
    expect(sheet.tracks[1].title).toBe("Main");
    expect(sheet.tracks[1].startSeconds).toBeCloseTo(195.4, 6);
    expect(sheet.tracks[1].endSeconds).toBeCloseTo(420, 6);
    expect(trackDuration(sheet.tracks[0])).toBeCloseTo(195.4, 6);
    expect(sheet.issues).toEqual([]);
  });

  it("exports csv", () => {
    const csv = cueToCsv(parseCue(CUE));
    expect(csv.split("\n")[0]).toBe("number,title,performer,start,end,seconds");
    expect(csv).toContain("Intro");
    expect(csv.trim().split("\n")).toHaveLength(4);
  });

  it("flags files without tracks", () => {
    expect(parseCue("hello").issues.length).toBeGreaterThan(0);
  });
});

function gradient(width: number, height: number, fn: (x: number, y: number) => [number, number, number]): { data: Uint8ClampedArray; width: number; height: number } {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const [r, g, b] = fn(x, y);
      const at = (y * width + x) * 4;
      data[at] = r;
      data[at + 1] = g;
      data[at + 2] = b;
      data[at + 3] = 255;
    }
  }
  return { data, width, height };
}

describe("video scope", () => {
  it("reads a flat grey frame", () => {
    const frame = gradient(32, 32, () => [128, 128, 128]);
    const scope = analyzeRgba(frame, { columns: 16 });
    expect(scope.luma.average).toBeGreaterThan(127);
    expect(scope.luma.average).toBeLessThan(129);
    expect(scope.luma.min).toBe(scope.luma.max);
    expect(scope.chroma.saturationAverage).toBeLessThan(0.01);
  });

  it("bands a black to white ramp", () => {
    const frame = gradient(64, 8, (x) => {
      const value = Math.round((x / 63) * 255);
      return [value, value, value];
    });
    const scope = analyzeRgba(frame, { columns: 8 });
    expect(scope.luma.min).toBe(0);
    expect(scope.luma.max).toBe(255);
    // Each column bucket should keep its own brightness rather than collapse.
    const firstColumn = Array.from(scope.waveform.histogram.subarray(0, 256));
    const lastColumn = Array.from(scope.waveform.histogram.subarray(7 * 256, 8 * 256));
    expect(firstColumn.indexOf(Math.max(...firstColumn))).toBeLessThan(64);
    expect(lastColumn.indexOf(Math.max(...lastColumn))).toBeGreaterThan(190);
  });

  it("puts saturated red away from the centre of the vectorscope", () => {
    const frame = gradient(16, 16, () => [255, 0, 0]);
    const scope = analyzeRgba(frame, { columns: 8 });
    let offset = 0;
    for (let index = 0; index < scope.vectorscope.grid.length; index += 1) {
      if (scope.vectorscope.grid[index] > 0) offset = Math.abs((index % 64) - 32);
    }
    expect(offset).toBeGreaterThan(8);
  });

  it("pixelates in blocks", () => {
    const frame = gradient(8, 8, (x) => (x < 4 ? [0, 0, 0] : [255, 255, 255]));
    const out = pixelateRgba(frame, 4);
    const at = (x: number, y: number) => out.data[(y * 8 + x) * 4];
    expect(at(0, 0)).toBe(at(3, 3));
    expect(at(4, 0)).toBe(at(7, 3));
    expect(at(0, 0)).not.toBe(at(4, 0));
  });
});

const ASSETMAP = `<AssetMap><AssetList>
  <Asset><Id>urn:uuid:cpl-1</Id><Path>CPL_TEST.xml</Path><Type>text/xml</Type></Asset>
  <Asset><Id>urn:uuid:pic-1</Id><Path>picture.mxf</Path><Type>application/mxf</Type></Asset>
</AssetList></AssetMap>`;

const CPL = `<CompositionPlaylist>
  <Id>urn:uuid:cpl-1</Id>
  <ContentTitleText>Craftisle_Test_FTR</ContentTitleText>
  <ContentKind>feature</ContentKind>
  <ReelList><Reel><Id>urn:uuid:reel-1</Id>
    <AssetList>
      <MainPicture><Id>urn:uuid:track-1</Id><TrackFileId>urn:uuid:pic-1</TrackFileId><Duration>1200</Duration></MainPicture>
      <MainSound><Id>urn:uuid:track-2</Id><TrackFileId>urn:uuid:snd-1</TrackFileId></MainSound>
    </AssetList>
    <Duration>1200</Duration>
  </Reel></ReelList>
  <EditRate>24 1</EditRate>
  <IntrinsicDuration>1200</IntrinsicDuration>
</CompositionPlaylist>`;

describe("dcp", () => {
  it("parses edit rate", () => {
    expect(parseEditRate("24 1")).toBe(24);
    expect(parseEditRate("48 1")).toBe(48);
    expect(parseEditRate("")).toBe(0);
  });

  it("reports duration and a missing sound asset", () => {
    const report = inspectDcp({ assetmap: ASSETMAP, cpl: CPL });
    expect(report.title).toBe("Craftisle_Test_FTR");
    expect(report.durationSeconds).toBeCloseTo(50, 6);
    expect(report.reels).toHaveLength(1);
    expect(report.assets).toHaveLength(2);
    const messages = report.issues.map((issue) => issue.message).join(" ");
    expect(messages).toContain("snd-1");
    expect(messages).toContain("MainSound");
  });

  it("errors when the map is missing", () => {
    const report = inspectDcp({ cpl: CPL });
    expect(report.issues.some((issue) => issue.level === "error" && issue.message.includes("ASSETMAP"))).toBe(true);
  });

  it("classifies a dropped folder", () => {
    const picked = classifyDcpFiles(["dcp/ASSETMAP.xml", "dcp/CPL_abc.xml", "dcp/PKL_abc.xml"]);
    expect(picked.assetmap).toContain("ASSETMAP");
    expect(picked.cpl).toContain("CPL");
    expect(picked.pkl).toContain("PKL");
  });
});

describe("storyboard", () => {
  it("parses captions with optional seconds", () => {
    const cells = parseStoryboardText("开场 航拍 | 6\n特写 |\n对白 近景\t3.5");
    expect(cells).toHaveLength(3);
    expect(cells[0].seconds).toBe(6);
    expect(cells[1].seconds).toBeNull();
    expect(cells[2].caption).toBe("对白 近景");
  });

  it("lays out a grid without overlap", () => {
    const cells = parseStoryboardText("a\nb\nc\nd");
    const plan = planStoryboard(cells, { columns: 2, tileWidth: 200, aspect: 9 / 16, gap: 10 });
    expect(plan.rows).toBe(2);
    expect(plan.width).toBe(2 * 200 + 3 * 10);
    expect(plan.boxes[1].x).toBeGreaterThan(plan.boxes[0].x);
    expect(plan.boxes[2].y).toBeGreaterThan(plan.boxes[0].y);
    expect(plan.height).toBe(plan.boxes[3].captionY + plan.captionHeight + 10);
  });

  it("wraps long captions and marks the truncation", () => {
    const lines = wrapCaption("a very long caption that will not fit in one line at this width", 200, 16, 2);
    expect(lines).toHaveLength(2);
    expect(lines[1].endsWith("…")).toBe(true);
  });
});
