"use client";

/**
 * Similar Photo Finder — perceptual hash grouping inside the files you pick.
 * Nothing is deleted: the browser cannot delete your files, and the page says so.
 */

import { useState } from "react";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { Button } from "@/components/ui/button";
import { fmtBytes } from "@/lib/tools-kit/format";
import { bitmapFromFile } from "@/lib/tools-kit/image-canvas";
import { dHash, hamming, type Bitmap } from "@/lib/tools-kit/image-pixel";

interface Photo {
  name: string;
  size: number;
  hash: string;
  thumbnail: string;
  bitmap: Bitmap;
}

interface Group {
  photos: Photo[];
  /** Largest Hamming distance inside the group. */
  spread: number;
}

function SimilarityRunner({ files, clear }: { files: File[]; clear: () => void }) {
  const [threshold, setThreshold] = useState(8);
  const [status, setStatus] = useState<"idle" | "working" | "done">("idle");
  const [progress, setProgress] = useState(0);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [message, setMessage] = useState<string | null>(null);

  const analyse = async () => {
    setStatus("working");
    setProgress(0);
    setMessage(null);
    setPhotos([]);
    setGroups([]);

    const found: Photo[] = [];
    const failed: string[] = [];

    for (let index = 0; index < files.length; index += 1) {
      const file = files[index];
      const decoded = await bitmapFromFile(file, { maxSide: 96 });
      if (decoded.ok) {
        const bitmap = decoded.value;
        found.push({
          name: file.name,
          size: file.size,
          hash: dHash(bitmap),
          thumbnail: "",
          bitmap,
        });
      } else {
        failed.push(`${file.name}: ${decoded.issues[0].message}`);
      }
      setProgress(Math.round(((index + 1) / files.length) * 100));
    }

    // Greedy clustering: take the first ungrouped photo and pull in everything
    // within the threshold of it.
    const remaining = [...found];
    const clusters: Group[] = [];
    while (remaining.length > 0) {
      const seed = remaining.shift() as Photo;
      const cluster: Photo[] = [seed];
      let spread = 0;
      for (let i = remaining.length - 1; i >= 0; i -= 1) {
        const distance = hamming(seed.hash, remaining[i].hash);
        if (distance <= threshold) {
          spread = Math.max(spread, distance);
          cluster.push(remaining[i]);
          remaining.splice(i, 1);
        }
      }
      if (cluster.length > 1) clusters.push({ photos: cluster, spread });
    }

    clusters.sort((a, b) => b.photos.length - a.photos.length);
    setPhotos(found);
    setGroups(clusters);
    setStatus("done");
    if (failed.length > 0) setMessage(`Skipped: ${failed.join("; ")}`);
  };

  const duplicates = groups.reduce((sum, group) => sum + group.photos.length - 1, 0);

  return (
    <div className="space-y-4" aria-live="polite">
      <div className="flex flex-wrap items-end gap-4">
        <div className="space-y-1.5">
          <label htmlFor="spf-threshold" className="block text-sm font-medium">
            Hamming distance threshold · {threshold}
          </label>
          <input
            id="spf-threshold"
            type="range"
            min={0}
            max={20}
            value={threshold}
            onChange={(event) => setThreshold(Number(event.target.value))}
            className="w-56"
          />
          <p className="text-xs text-muted-foreground">
            0 means identical hashes only. 8 is a good default; above 12 unrelated photos start to group.
          </p>
        </div>
        <Button type="button" onClick={() => void analyse()} disabled={status === "working"}>
          {status === "working" ? `Hashing… ${progress}%` : `Analyse ${files.length} photo(s)`}
        </Button>
        <Button type="button" variant="ghost" onClick={clear} disabled={status === "working"}>
          Start over
        </Button>
      </div>

      {status === "working" && (
        <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
          <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${progress}%` }} />
        </div>
      )}

      {message && (
        <p className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
          {message}
        </p>
      )}

      {status === "done" && (
        <p className="text-sm text-muted-foreground">
          {photos.length} photo(s) hashed · {groups.length} similar group(s) · {duplicates} likely
          duplicate(s). Nothing was deleted — the browser cannot delete your files. Use the list to decide
          what to remove yourself.
        </p>
      )}

      {groups.map((group, index) => (
        <section key={index} className="rounded-xl border bg-card p-3">
          <h2 className="mb-2 text-sm font-semibold">
            Group {index + 1} — {group.photos.length} photos, maximum distance {group.spread}
          </h2>
          <ul className="space-y-1 text-sm">
            {group.photos.map((photo) => (
              <li key={photo.name} className="flex flex-wrap justify-between gap-2 border-b py-1 last:border-b-0">
                <span className="truncate font-medium">{photo.name}</span>
                <span className="font-mono text-xs text-muted-foreground">
                  {photo.hash} · {fmtBytes(photo.size)}
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-muted-foreground">
            Keep whichever copy you prefer — the ones above are near-duplicates by perceptual hash, not
            byte-identical files. For exact duplicates use the Find Duplicates tool.
          </p>
        </section>
      ))}

      {status === "done" && groups.length === 0 && (
        <p className="text-sm text-muted-foreground">
          No two photos in this batch are within a Hamming distance of {threshold}. Raise the threshold to
          look for looser matches.
        </p>
      )}
    </div>
  );
}

export default function SimilarPhotoFinderTool() {
  return (
    <FileDropShell
      accept="image/*"
      multiple
      maxFiles={200}
      maxBytes={30 * 1024 * 1024}
      instructions="Drop up to 200 photos. Each is hashed to a 64-bit perceptual fingerprint on this device and grouped with near-duplicates — nothing is uploaded and nothing is deleted."
      renderResult={(files, { clear }) => <SimilarityRunner files={files} clear={clear} />}
    />
  );
}
