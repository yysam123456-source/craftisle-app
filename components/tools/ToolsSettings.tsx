"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useTheme } from "next-themes";
import { Trash2, Coffee, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useRecentlyUsed } from "@/hooks/use-recently-used";
import { useFavorites } from "@/hooks/use-favorites";

const DISABLED_KEY = "craftisle-recently-used-disabled";
const SIDEBAR_KEY = "craftisle-sidebar-collapsed";

/** 工具区本地偏好 —— JellyKit Settings 对齐。所有状态存在本浏览器，不账号、不同步。 */
export function ToolsSettings() {
  const { theme, setTheme } = useTheme();
  const { recent, clear } = useRecentlyUsed();
  const { favorites } = useFavorites();
  const [recentEnabled, setRecentEnabled] = useState(true);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [usage, setUsage] = useState(0);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      setRecentEnabled(localStorage.getItem(DISABLED_KEY) !== "1");
      setSidebarCollapsed(localStorage.getItem(SIDEBAR_KEY) === "1");
      // 估算本地存储占用（UTF-16 ≈ 2 bytes/char）
      let bytes = 0;
      for (let i = 0; i < localStorage.length; i += 1) {
        const key = localStorage.key(i);
        if (!key) continue;
        bytes += (key.length + (localStorage.getItem(key) || "").length) * 2;
      }
      setUsage(bytes);
    } catch {
      // ignore
    }
    setReady(true);
  }, []);

  const toggleRecent = () => {
    const next = !recentEnabled;
    setRecentEnabled(next);
    try {
      localStorage.setItem(DISABLED_KEY, next ? "0" : "1");
    } catch {
      // ignore
    }
  };

  const toggleSidebar = () => {
    const next = !sidebarCollapsed;
    setSidebarCollapsed(next);
    try {
      localStorage.setItem(SIDEBAR_KEY, next ? "1" : "0");
    } catch {
      // ignore
    }
  };

  const eraseAll = () => {
    try {
      const keys = [
        "craftisle-tool-favorites",
        "craftisle-favorites",
        "craftisle-recently-used-tools",
        "craftisle-sidebar-collapsed",
        "craftisle-recently-used-disabled",
      ];
      keys.forEach((k) => localStorage.removeItem(k));
    } catch {
      // ignore
    }
    clear();
    setRecentEnabled(true);
    setSidebarCollapsed(false);
    setUsage(0);
  };

  const formatBytes = (b: number) =>
    b < 1024 ? `${b} B` : `${(b / 1024).toFixed(1)} KB`;

  return (
    <div className="mx-auto max-w-2xl space-y-8 px-4 py-10">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Settings</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Everything here is stored in this browser only. Nothing is synced or sent anywhere.
        </p>
      </div>

      <section className="rounded-xl border p-5">
        <h2 className="text-lg font-semibold">Theme</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Light is the default. Dark keeps the same borders and colors. System follows your device.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          {(["light", "dark", "system"] as const).map((t) => (
            <Button
              key={t}
              variant={theme === t ? "default" : "outline"}
              size="sm"
              onClick={() => setTheme(t)}
              className="capitalize"
            >
              {t}
            </Button>
          ))}
        </div>
      </section>

      <section className="rounded-xl border p-5">
        <h2 className="text-lg font-semibold">Recently used tools</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Remember which tools you opened, used to order search results and the tool list.
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Button variant={recentEnabled ? "default" : "outline"} size="sm" onClick={toggleRecent}>
            {recentEnabled ? "On" : "Off"}
          </Button>
          <Button variant="outline" size="sm" onClick={clear} disabled={recent.length === 0}>
            <Trash2 className="mr-1 h-3.5 w-3.5" /> Clear history ({recent.length})
          </Button>
        </div>
      </section>

      <section className="rounded-xl border p-5">
        <h2 className="text-lg font-semibold">Sidebar</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Collapse the tools sidebar to icons for more room.
        </p>
        <div className="mt-4">
          <Button variant={sidebarCollapsed ? "default" : "outline"} size="sm" onClick={toggleSidebar}>
            {sidebarCollapsed ? "Collapsed" : "Expanded"}
          </Button>
        </div>
      </section>

      <section className="rounded-xl border p-5">
        <h2 className="text-lg font-semibold">Local data</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {ready ? formatBytes(usage) : "—"} stored by this app in this browser. Includes
          favorites ({favorites.size}), history and preferences.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Button variant="destructive" size="sm" onClick={eraseAll}>
            <Trash2 className="mr-1 h-3.5 w-3.5" /> Erase all local data
          </Button>
          <Link href="/privacy">
            <Button variant="ghost" size="sm">
              <ShieldCheck className="mr-1 h-3.5 w-3.5" /> How your data is handled
            </Button>
          </Link>
        </div>
      </section>

      <section className="rounded-xl border p-5">
        <h2 className="text-lg font-semibold">Support Craftisle</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Craftisle is free, with no accounts. If it saves you time, you can support it.
        </p>
        <a
          href="https://buymeacoffee.com/craftisle"
          target="_blank"
          rel="noopener noreferrer"
          className="mt-4 inline-flex"
        >
          <Button size="sm">
            <Coffee className="mr-1 h-3.5 w-3.5" /> Buy me a coffee
          </Button>
        </a>
      </section>
    </div>
  );
}
