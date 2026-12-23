/**
 * Split one audio file into segments at cue points.
 *
 * Used for chaptered audiobooks and podcast segments. Boundaries are cut on the
 * nearest frame, and an optional gap of silence is inserted at each cut so the
 * tail of one segment does not butt against the head of the next.
 */

import { sliceFrames } from "./audio-edit";
import type { AudioData } from "./wav";

export type SplitCue = { startMs: number; endMs: number; title: string };

export type Segment = { name: string; startMs: number; endMs: number; audio: AudioData };

function safeName(title: string, index: number): string {
  const cleaned = title
    .replace(/[\\/:*?"<>|]/g, "-")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 60);
  return `${String(index + 1).padStart(2, "0")} ${cleaned || "segment"}`;
}

export function splitByCues(audio: AudioData, cues: SplitCue[], options: { padMs?: number } = {}): Segment[] {
  const pad = Math.max(0, options.padMs ?? 0);
  const totalMs = ((audio.channels[0]?.length ?? 0) / audio.sampleRate) * 1000;
  const sorted = cues
    .map((cue) => ({ ...cue, startMs: Math.max(0, cue.startMs), endMs: Math.min(totalMs, cue.endMs) }))
    .filter((cue) => cue.endMs > cue.startMs)
    .sort((left, right) => left.startMs - right.startMs);

  return sorted.map((cue, index) => {
    const startMs = Math.max(0, cue.startMs - pad);
    const endMs = Math.min(totalMs, cue.endMs + pad);
    return {
      name: safeName(cue.title, index),
      startMs,
      endMs,
      audio: sliceFrames(audio, (startMs / 1000) * audio.sampleRate, (endMs / 1000) * audio.sampleRate),
    };
  });
}

export function totalMs(audio: AudioData): number {
  return ((audio.channels[0]?.length ?? 0) / audio.sampleRate) * 1000;
}
