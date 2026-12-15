import path from "path";
import { copyFileSync, rmSync } from "fs";
import type { Plugin } from "vite";

/**
 * Serves the app from `app.html` on Vercel. Vercel answers a path from a file before any rewrite,
 * so a `dist/index.html` would answer `/` itself and the rewrite of `/` to the marketing site
 * (vercel.json, docs/site-cms-plan.md §3.6) would never run. The SPA fallback points at
 * `/app.html`. Locally `index.html` stays, so `vite preview` and the tests are unchanged.
 */
export function appEntryFile(): Plugin {
  let outDir = "dist";
  return {
    name: "app-entry-file",
    apply: "build",
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      copyFileSync(
        path.join(outDir, "index.html"),
        path.join(outDir, "app.html"),
      );
      if (process.env.VERCEL === "1") {
        rmSync(path.join(outDir, "index.html"));
      }
    },
  };
}
