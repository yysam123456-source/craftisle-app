"use client";

/**
 * Thin wrappers over Web Audio: decode a user file into channel arrays, and
 * audition a result without uploading anything. Every audio tool on the site
 * resolves to these two calls, so the quirks live in one place.
 */

import type { AudioData } from "@/lib/tools-kit/wav";

type AudioContextCtor = typeof AudioContext;

function getContextCtor(): AudioContextCtor {
  const ctor =
    typeof window !== "undefined"
      ? window.AudioContext ?? (window as unknown as { webkitAudioContext?: AudioContextCtor }).webkitAudioContext
      : undefined;
  if (!ctor) throw new Error("这个浏览器不支持 Web Audio，无法解码音频。");
  return ctor;
}

/**
 * Decode any browser-supported container (MP3, M4A, OGG, WAV, FLAC) to floats.
 * Safari still ships the callback form only, so the promise form is feature
 * detected rather than assumed.
 */
export async function decodeAudioFile(file: File): Promise<AudioData> {
  const ctor = getContextCtor();
  const context = new ctor();
  try {
    const bytes = await file.arrayBuffer();
    const buffer = await new Promise<AudioBuffer>((resolve, reject) => {
      const maybePromise = context.decodeAudioData(
        bytes,
        (decoded) => resolve(decoded),
        (error) => reject(error instanceof Error ? error : new Error("浏览器无法解码这个音频文件。")),
      );
      if (maybePromise && typeof maybePromise.then === "function") {
        maybePromise.then(resolve).catch(reject);
      }
    });
    const channels: Float32Array[] = [];
    for (let index = 0; index < buffer.numberOfChannels; index += 1) {
      channels.push(buffer.getChannelData(index).slice());
    }
    return { sampleRate: buffer.sampleRate, channels };
  } finally {
    void context.close();
  }
}

export interface Playback {
  stop: () => void;
}

/** Play channel arrays straight to the speakers; caller must stop it. */
export function playAudio(audio: AudioData): Playback {
  const ctor = getContextCtor();
  const context = new ctor();
  const buffer = context.createBuffer(audio.channels.length, audio.channels[0].length, audio.sampleRate);
  audio.channels.forEach((channel, index) => buffer.copyToChannel(channel, index));
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.connect(context.destination);
  source.start();

  let stopped = false;
  const stop = () => {
    if (stopped) return;
    stopped = true;
    try {
      source.stop();
    } catch {
      /* already ended */
    }
    void context.close();
  };
  source.onended = stop;
  return { stop };
}
