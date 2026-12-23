import { describe, expect, it } from "vitest";
import { layoutAssCue, parseAssColour, parseAssScript, stripAssTags, styleForCue } from "../ass-style";

const SAMPLE = `[Script Info]
Title: demo
PlayResX: 1920
PlayResY: 1080

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Main,Arial,72,&H00FFFFFF,&H000000FF,&H00000000,&H64000000,-1,0,0,0,100,100,0,0,1,3,1,2,60,60,48,1
Style: Top,Georgia,48,&H0000FF00,&H00FFFFFF,&H00101010,&H80000000,0,-1,0,0,100,100,0,0,1,2,0,9,20,20,20,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
Dialogue: 0,0:00:01.00,0:00:03.00,Main,,0,0,0,,{\\i1}Hello\\Nworld
`;

describe("ass script parsing", () => {
  it("reads the resolution", () => {
    const script = parseAssScript(SAMPLE);
    expect(script.playResX).toBe(1920);
    expect(script.playResY).toBe(1080);
  });

  it("reads both styles with their flags", () => {
    const script = parseAssScript(SAMPLE);
    expect(script.styleOrder).toEqual(["Main", "Top"]);
    expect(script.styles.Main.bold).toBe(true);
    expect(script.styles.Main.fontSize).toBe(72);
    expect(script.styles.Main.alignment).toBe(2);
    expect(script.styles.Top.italic).toBe(true);
    expect(script.styles.Top.alignment).toBe(9);
  });

  it("falls back to a default style when there is no table", () => {
    const script = parseAssScript("[Script Info]\nTitle: x");
    expect(script.styleOrder).toEqual(["Default"]);
    expect(script.playResX).toBe(384);
  });

  it("looks up a style without caring about case", () => {
    const script = parseAssScript(SAMPLE);
    expect(styleForCue(script, "main").name).toBe("Main");
    expect(styleForCue(script, "missing").name).toBe("Main");
  });
});

describe("ass colours", () => {
  it("reads BGR with inverted alpha", () => {
    const colour = parseAssColour("&H6400FF00");
    expect(colour).toEqual({ r: 0, g: 255, b: 0, a: 0x64 });
  });

  it("renders opaque white as full alpha", () => {
    const script = parseAssScript(SAMPLE);
    expect(layoutAssCue("x", script.styles.Main, script, 1920, 1080, () => 10).color).toBe("rgba(255, 255, 255, 1)");
  });
});

describe("override tags", () => {
  it("drops brace blocks and turns \\N into a newline", () => {
    expect(stripAssTags("{\\i1}Hello\\Nworld")).toBe("Hello\nworld");
  });
});

describe("layout", () => {
  const measure = (line: string, fontSize: number) => line.length * fontSize * 0.5;

  it("scales the font to the frame and puts a bottom-centre cue near the bottom", () => {
    const script = parseAssScript(SAMPLE);
    const layout = layoutAssCue("Hello", script.styles.Main, script, 960, 540, measure);
    expect(layout.fontSize).toBe(36); // 72 × 0.5
    expect(layout.align).toBe("center");
    expect(layout.x).toBe(480);
    expect(layout.y).toBeLessThan(540);
    expect(layout.y).toBeGreaterThan(400);
    expect(layout.lines).toEqual(["Hello"]);
  });

  it("puts a top-right cue in the top right corner", () => {
    const script = parseAssScript(SAMPLE);
    const layout = layoutAssCue("Hi", script.styles.Top, script, 1920, 1080, measure);
    expect(layout.align).toBe("right");
    expect(layout.x).toBe(1900);
    expect(layout.y).toBe(20);
  });

  it("keeps multi-line cues as separate lines", () => {
    const script = parseAssScript(SAMPLE);
    const layout = layoutAssCue("one\\Ntwo", script.styles.Main, script, 1920, 1080, measure);
    expect(layout.lines).toEqual(["one", "two"]);
  });
});
