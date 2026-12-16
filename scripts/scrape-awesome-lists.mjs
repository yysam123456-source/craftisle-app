#!/usr/bin/env node

/**
 * Scrape Awesome Lists data
 * Fetches awesome-selfhosted data from GitHub
 * 
 * Usage: node scripts/scrape-awesome-lists.mjs
 * Requires: no API key (uses raw GitHub content)
 */

import { writeFileSync, readFileSync, existsSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const DATA_DIR = join(__dirname, "..", "public", "data");
const OUTPUT_FILE = join(DATA_DIR, "awesome-selfhosted-resources.json");
// 🔴 2026-12-16: 手写评测页白名单。本脚本每次全量重写 OUTPUT_FILE，
//    之前手工补的 awesome-selfhosted--* id 会被冲掉 ⇒ 26 篇手写页 404。
//    抓取后强制合并这份白名单，保证「写了评测的页面」永远可访问。
const HANDWRITTEN_FILE = join(DATA_DIR, "_handwritten-awesome.json");

// Awesome-Selfhosted GitHub repo
const AWESOME_SELFHOSTED_URL = "https://raw.githubusercontent.com/awesome-selfhosted/awesome-selfhosted/master/README.md";

async function scrapeAwesomeSelfhosted() {
  console.log("🔄 Scraping Awesome-Selfhosted...\n");
  
  try {
    const resp = await fetch(AWESOME_SELFHOSTED_URL);
    if (!resp.ok) {
      throw new Error(`HTTP ${resp.status}`);
    }
    
    const markdown = await resp.text();
    console.log(`  ✓ Fetched README.md (${(markdown.length / 1024).toFixed(1)} KB)`);
    
    // Parse markdown to extract resources
    const resources = [];
    const lines = markdown.split("\n");
    
    let currentCategory = "";
    for (const line of lines) {
      // Category headings (## or ###)
      if (line.startsWith("## ") || line.startsWith("### ")) {
        currentCategory = line.replace(/^#+\s+/, "").trim();
        continue;
      }
      
      // Resource links: - [Name](url) - Description
      const match = line.match(/^-\s+\[([^\]]+)\]\(([^\)]+)\)\s*-\s*(.+)$/);
      if (match) {
        const [, name, url, description] = match;
        resources.push({
          name,
          url,
          description: description.trim(),
          category: currentCategory,
        });
      }
    }
    
    console.log(`  ✓ Parsed ${resources.length} resources`);

    // 🔴 强制合并手写白名单：按 name 匹配则注入 id（不覆盖抓取到的最新描述/URL），
    //    匹配不到则补一条完整条目。幂等，可安全重复运行。
    let mergedCount = 0;
    let addedCount = 0;
    if (existsSync(HANDWRITTEN_FILE)) {
      const handwritten = JSON.parse(readFileSync(HANDWRITTEN_FILE, "utf-8"));
      const byName = new Map(
        resources.map((r) => [r.name.toLowerCase(), r]),
      );
      for (const hw of handwritten) {
        const hit = byName.get(hw.name.toLowerCase());
        if (hit) {
          if (hit.id !== hw.id) { hit.id = hw.id; mergedCount++; }
        } else if (!resources.some((r) => r.id === hw.id)) {
          resources.push({
            id: hw.id,
            name: hw.name,
            url: hw.url,
            description: hw.description,
            category: hw.category || "Software",
          });
          addedCount++;
        }
      }
      console.log(`  ✓ Handwritten pages: ${mergedCount} ids restored, ${addedCount} entries added`);
    } else {
      console.warn(`  ⚠️  Handwritten whitelist missing (${HANDWRITTEN_FILE}) — skip merge`);
    }

    // Save to JSON file
    const data = {
      updatedAt: new Date().toISOString(),
      count: resources.length,
      resources,
    };
    
    writeFileSync(OUTPUT_FILE, JSON.stringify(data, null, 2));
    console.log(`\n✅ Done! Saved ${resources.length} resources to ${OUTPUT_FILE}`);
    
    return resources.length;
  } catch (err) {
    console.error(`❌ Error: ${err.message}`);
    return 0;
  }
}

async function main() {
  await scrapeAwesomeSelfhosted();
}

main().catch((err) => {
  console.error("❌ Error:", err.message);
  process.exit(1);
});
