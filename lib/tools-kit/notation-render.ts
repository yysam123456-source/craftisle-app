/**
 * Engrave a Score with VexFlow, to SVG (for the page) or a canvas (for PNG/PDF).
 * VexFlow is imported lazily: only the four notation tools pay for it.
 */

import { systems, type Score } from "./notation";

export interface RenderOptions {
  /** Target width in CSS pixels, before scaling. */
  width?: number;
  scale?: number;
  measuresPerSystem?: number;
}

export interface RenderResult {
  width: number;
  height: number;
  systems: number;
}

interface VexModule {
  Renderer: (new (element: HTMLElement | HTMLCanvasElement, backend: number) => {
    resize(width: number, height: number): void;
    getContext(): unknown;
  }) & { Backends: { SVG: number; CANVAS: number } };
  Stave: new (x: number, y: number, width: number) => {
    addClef(clef: string): unknown;
    addTimeSignature(signature: string): unknown;
    addKeySignature(signature: string): unknown;
    setContext(context: unknown): unknown;
    draw(): void;
    getWidth(): number;
  };
  StaveNote: new (spec: { keys: string[]; duration: string; clef?: string; auto_stem?: boolean }) => {
    addModifier(modifier: unknown, index?: number): unknown;
    setStemDirection(direction: number): unknown;
  };
  Accidental: new (symbol: string) => unknown;
  Voice: new (spec: { num_beats: number; beat_value: number }) => {
    setStrict(strict: boolean): unknown;
    addTickables(notes: unknown[]): unknown;
    draw(context: unknown, stave: unknown): void;
  };
  Formatter: new () => {
    joinVoices(voices: unknown[]): { format(voices: unknown[], width: number): void };
    format(voices: unknown[], width: number): void;
  };
  Beam: { generateBeams(notes: unknown[], options?: unknown): unknown[] };
}

const SYSTEM_HEIGHT = 130;
const LEFT_MARGIN = 10;
const TOP_MARGIN = 40;

export async function loadVex(): Promise<VexModule> {
  const mod = (await import("vexflow")) as unknown as VexModule & { default?: VexModule };
  return (mod.default ?? mod) as VexModule;
}

/** Draw the score into a container (SVG) or a canvas. Returns the used size. */
export async function engrave(
  score: Score,
  target: HTMLElement | HTMLCanvasElement,
  options: RenderOptions = {},
): Promise<RenderResult> {
  const { Renderer, Stave, StaveNote, Accidental, Voice, Formatter, Beam } = await loadVex();
  const width = Math.max(360, options.width ?? 900);
  const scale = Math.max(0.5, Math.min(3, options.scale ?? 1));
  const perSystem = Math.max(1, options.measuresPerSystem ?? 4);
  const groups = systems(score.measures, perSystem);
  const height = TOP_MARGIN + groups.length * SYSTEM_HEIGHT + 20;

  const isCanvas = target instanceof HTMLCanvasElement;
  const renderer = new Renderer(target, isCanvas ? Renderer.Backends.CANVAS : Renderer.Backends.SVG);
  renderer.resize(width * scale, height * scale);
  const context = renderer.getContext();
  const ctx = context as { scale?(x: number, y: number): void; setFillStyle?(style: string): void; setStrokeStyle?(style: string): void };
  ctx.scale?.(scale, scale);

  const ink = "#111827";
  ctx.setFillStyle?.(ink);
  ctx.setStrokeStyle?.(ink);

  groups.forEach((group, systemIndex) => {
    const y = TOP_MARGIN + systemIndex * SYSTEM_HEIGHT;
    const staveWidth = width - LEFT_MARGIN * 2;
    const stave = new Stave(LEFT_MARGIN, y, staveWidth);
    if (systemIndex === 0) {
      stave.addClef(score.clef);
      stave.addKeySignature(score.keySignature);
      stave.addTimeSignature(`${score.meter[0]}/${score.meter[1]}`);
    }

    const tickables: unknown[] = [];
    for (const measure of group) {
      const notes = measure.notes.map((note) => {
        const staveNote = new StaveNote({
          keys: note.rest ? [score.clef === "bass" ? "d/3" : "b/4"] : note.keys,
          duration: note.rest ? `${note.duration}r` : note.duration,
          clef: score.clef,
          auto_stem: true,
        });
        for (const accidental of note.accidentals) {
          (staveNote as unknown as { addModifier(m: unknown, i?: number): void }).addModifier(new Accidental(accidental), 0);
        }
        return staveNote;
      });
      tickables.push(...notes);
    }

    try {
      const staveContext = stave.setContext(context) as { draw(): void };
      staveContext.draw();
      const voice = new Voice({ num_beats: score.meter[0], beat_value: score.meter[1] });
      voice.setStrict(false);
      voice.addTickables(tickables);
      const formatter = new Formatter();
      formatter.joinVoices([voice]).format([voice], Math.max(80, stave.getWidth() - 60));
      const beams = Beam.generateBeams(tickables);
      voice.draw(context, stave);
      for (const beam of beams) (beam as { setContext(c: unknown): { draw(): void } }).setContext(context).draw();
    } catch (cause) {
      throw new Error(`VexFlow could not engrave this system: ${(cause as Error).message}`);
    }
  });

  return { width: width * scale, height: height * scale, systems: groups.length };
}

/** Serialise the SVG a container now holds, for a download. */
export function svgToBlob(container: HTMLElement): Blob | null {
  const svg = container.querySelector("svg");
  if (!svg) return null;
  const clone = svg.cloneNode(true) as SVGElement;
  const bounds = svg.getBoundingClientRect();
  clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  clone.setAttribute("width", String(Math.ceil(bounds.width)));
  clone.setAttribute("height", String(Math.ceil(bounds.height)));
  return new Blob([new XMLSerializer().serializeToString(clone)], { type: "image/svg+xml" });
}
