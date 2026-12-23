"use client";

import { useEffect, useState } from "react";
import type { AudioData } from "@/lib/tools-kit/wav";
import { decodeAudioFile } from "./audio-context";

export interface DecodedState {
  audio: AudioData | null;
  loading: boolean;
  error: string | null;
}

/** Decode once per file, cancel-safe: a stale decode must not overwrite state. */
export function useDecodedAudio(file: File | undefined): DecodedState {
  const [state, setState] = useState<DecodedState>({ audio: null, loading: Boolean(file), error: null });

  useEffect(() => {
    if (!file) {
      setState({ audio: null, loading: false, error: null });
      return;
    }
    let alive = true;
    setState({ audio: null, loading: true, error: null });
    decodeAudioFile(file)
      .then((audio) => {
        if (alive) setState({ audio, loading: false, error: null });
      })
      .catch((error: unknown) => {
        if (alive) {
          setState({
            audio: null,
            loading: false,
            error:
              error instanceof Error
                ? `${error.message} 浏览器只能解码 MP3、M4A、WAV、OGG、FLAC，别的容器请先转换。`
                : "解码失败。",
          });
        }
      });
    return () => {
      alive = false;
    };
  }, [file]);

  return state;
}
