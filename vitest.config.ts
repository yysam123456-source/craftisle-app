import path from "node:path";
import { defineConfig } from "vitest/config";

/**
 * Vitest config, added with the tool kits (2026-12, B1).
 *
 * Scope is deliberately narrow: only `lib/tools-kit/__tests__/**`. The kits are
 * pure TypeScript, so they run in a node environment with no DOM shim. Nothing
 * here is part of `next build` — the tests are a development aid, not a build
 * step (see architecture doc appendix A9).
 */
export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "."),
    },
  },
  test: {
    include: ["lib/tools-kit/__tests__/**/*.test.ts"],
    environment: "node",
  },
});
