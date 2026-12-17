import react from "@vitejs/plugin-react-swc";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      "@functions": fileURLToPath(
        new URL("./supabase/functions", import.meta.url),
      ),
      "npm:zod@3.25.76": path.resolve(
        fileURLToPath(new URL(".", import.meta.url)),
        "node_modules/zod",
      ),
    },
    dedupe: ["react", "react-dom"],
  },
  test: {
    clearMocks: true,
    projects: [
      {
        extends: true,
        test: {
          name: "frontend",
          environment: "happy-dom",
          setupFiles: ["./src/test/setup.ts"],
          include: ["src/**/*.test.{ts,tsx,mjs}"],
        },
      },
      {
        extends: true,
        test: {
          name: "node",
          environment: "node",
          include: [
            "render-worker/test/**/*.test.ts",
            // render-job.mjs of the Remotion worker, run with Remotion faked.
            "workers/creative-video/remotion/test/**/*.test.mjs",
            "scripts/**/*.test.mjs",
            "scripts/**/*.test.ts",
            "vite-plugins/**/*.test.ts",
            ".github/scripts/**/*.test.mjs",
            ".claude/hooks/**/*.test.mjs",
            ".claude/hooks/**/*.test.ts",
            // The Chrome extension has no runner of its own; its pure modules run here.
            "extension/src/**/*.test.ts",
            "extension/build/**/*.test.ts",
          ],
        },
      },
    ],
  },
});
