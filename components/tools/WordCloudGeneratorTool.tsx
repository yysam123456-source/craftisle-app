"use client";

/** Deterministic local word cloud drawn into the shared canvas shell. */

import { useEffect, useMemo, useRef, useState } from "react";
import { CanvasShell } from "@/components/tools/shells/CanvasShell";
import { Textarea } from "@/components/ui/textarea";
import { wordCloudLayout } from "@/lib/tools-kit/text-visual";

const STOPWORDS = new Set(["the", "and", "for", "with", "that", "this", "from", "are", "was", "you", "your", "but", "not", "have", "has", "will", "into", "about"]);

export default function WordCloudGeneratorTool() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [text, setText] = useState("Type some text here. The same words appear again and again to build a cloud.");
  const [byChar, setByChar] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const words = useMemo(() => {
    const tokens = byChar
      ? Array.from(text).filter((char) => !/\s|[\u2000-\u206f]/.test(char))
      : text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
    const counts = new Map<string, number>();
    for (const token of tokens) {
      if (token.length < 2 && !byChar) continue;
      if (!byChar && STOPWORDS.has(token)) continue;
      counts.set(token, (counts.get(token) ?? 0) + 1);
    }
    return Array.from(counts.entries()).map(([word, count]) => ({ text: word, count }));
  }, [text, byChar]);

  useEffect(() => {
    const layout = wordCloudLayout(words, { width: 800, height: 600 });
    if (!layout.ok) {
      setMessage(layout.issues[0].message);
      return;
    }
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.textAlign = "center";
    context.textBaseline = "middle";
    const palette = ["#1e3a8a", "#0369a1", "#0f766e", "#7c3aed", "#b45309", "#be123c"];
    layout.value.forEach((word, index) => {
      context.save();
      context.fillStyle = palette[index % palette.length];
      context.font = `600 ${word.size}px system-ui, sans-serif`;
      context.translate(word.x, word.y);
      context.rotate((word.angle * Math.PI) / 180);
      context.fillText(word.text, 0, 0);
      context.restore();
    });
    setMessage(`${layout.value.length} distinct words placed locally.`);
  }, [words]);

  return (
    <div className="space-y-5">
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-1.5">
          <label htmlFor="wc-text" className="block text-sm font-medium">Text</label>
          <Textarea id="wc-text" value={text} rows={10} onChange={(event) => setText(event.target.value)} className="min-h-[220px] text-sm" />
        </div>
        <div className="space-y-3">
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={byChar} onChange={(event) => setByChar(event.target.checked)} />
            Treat each Han character as a word
          </label>
          <p className="text-sm text-muted-foreground">
            A stop-word list removes common English words. Chinese needs your own segmentation —
            choose the per-character option if the text is not space-separated. The layout is a
            deterministic spiral, not AI, and nothing is uploaded.
          </p>
        </div>
      </div>
      <CanvasShell
        width={800}
        height={600}
        canvasRef={canvasRef}
        alt="Word cloud generated from the pasted text"
        exportName="word-cloud"
        message={message}
      />
    </div>
  );
}
