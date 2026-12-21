"use client";

/** One local checklist with progress tracking and up/down ordering. */

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { copyText } from "@/lib/tools-kit/copy";
import { downloadText } from "@/lib/tools-kit/download";
import { load, save, storageAvailable } from "@/lib/tools-kit/local-store";
import { progressBar } from "@/lib/tools-kit/text-visual";

const KEY = "craftisle-todo-v1";

interface Item {
  text: string;
  done: boolean;
}

function parseItems(text: string): Item[] {
  return text.split(/\r?\n/).filter((line) => line.trim()).map((line) => {
    const done = /^\[[xX]\]\s*/.test(line);
    return { text: line.replace(/^\[[xX]\]\s*/, ""), done };
  });
}

function serializeItems(items: Item[]): string {
  return items.map((item) => `${item.done ? "[x]" : "[ ]"} ${item.text}`).join("\n");
}

export default function OnlineTodoListTool() {
  const [source, setSource] = useState(() => load(KEY, "[ ] Write the first task\n[ ] Tick it off"));
  const [items, setItems] = useState<Item[]>(() => parseItems(load(KEY, "[ ] Write the first task\n[ ] Tick it off")));
  const [persistent, setPersistent] = useState(true);

  useEffect(() => {
    setPersistent(storageAvailable());
  }, []);

  useEffect(() => {
    setItems(parseItems(source));
    save(KEY, source);
  }, [source]);

  const updateItems = (next: Item[]) => {
    setItems(next);
    const text = serializeItems(next);
    setSource(text);
    save(KEY, text);
  };

  const toggle = (index: number) => {
    updateItems(items.map((item, position) => position === index ? { ...item, done: !item.done } : item));
  };

  const move = (index: number, delta: number) => {
    const target = index + delta;
    if (target < 0 || target >= items.length) return;
    const next = items.slice();
    [next[index], next[target]] = [next[target], next[index]];
    updateItems(next);
  };

  const done = items.filter((item) => item.done).length;
  const progress = progressBar(done, items.length);

  return (
    <div className="space-y-5">
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-1.5">
          <label htmlFor="todo-source" className="block text-sm font-medium">Checklist source</label>
          <Textarea id="todo-source" value={source} rows={10} onChange={(event) => setSource(event.target.value)} className="font-mono text-xs" />
          <p className="text-xs text-muted-foreground">One task per line; prefix [x] to mark done.</p>
        </div>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <p className="text-sm font-medium">Tasks</p>
            <ul className="max-h-72 space-y-1 overflow-auto rounded-xl border bg-card p-2">
              {items.map((item, index) => (
                <li key={`${index}-${item.text}`} className="flex items-center gap-2 rounded px-2 py-1 text-sm">
                  <input type="checkbox" checked={item.done} onChange={() => toggle(index)} aria-label={`Toggle ${item.text}`} />
                  <span className={`flex-1 ${item.done ? "text-muted-foreground line-through" : ""}`}>{item.text}</span>
                  <button type="button" onClick={() => move(index, -1)} disabled={index === 0} aria-label="Move up" className="px-1">↑</button>
                  <button type="button" onClick={() => move(index, 1)} disabled={index === items.length - 1} aria-label="Move down" className="px-1">↓</button>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="mb-1 text-sm font-medium">Progress</p>
            <div className="h-3 w-full overflow-hidden rounded-full bg-muted">
              <div className="h-full bg-primary transition-all" style={{ width: `${progress.percent}%` }} />
            </div>
            <p className="mt-1 font-mono text-xs text-muted-foreground">{progress.text}</p>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" onClick={() => { void copyText(source).then(() => undefined); }} disabled={!source}>Copy list</Button>
        <Button type="button" variant="outline" onClick={() => downloadText(source, "todo-list.txt")} disabled={!source}>Download .txt</Button>
      </div>
      <p className="text-sm text-muted-foreground">
        {persistent
          ? "This list is stored in this browser's localStorage only."
          : "Storage is unavailable — the list lasts only for this session."}
        It is a single list with no sharing, reminders, cloud sync or drag-and-drop; use the up and down
        buttons to reorder.
      </p>
    </div>
  );
}
