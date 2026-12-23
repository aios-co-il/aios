import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { cpSync, existsSync } from "fs";
import { componentTagger } from "lovable-tagger";
import { meetingBotPicture } from "./vite-plugins/meetingBotPicture";
import { prerenderLegalPages } from "./vite-plugins/prerenderLegalPages";
import { appEntryFile } from "./vite-plugins/appEntryFile";

/** Copy pdf.js CMap + standard font assets so Hebrew PDFs render correctly in production. */
function pdfjsAssetsPlugin() {
  const copy = (outDir: string) => {
    const from = path.join(__dirname, "node_modules/pdfjs-dist");
    if (!existsSync(from)) {
      return;
    }
    cpSync(path.join(from, "cmaps"), path.join(outDir, "cmaps"), {
      recursive: true,
    });
    cpSync(
      path.join(from, "standard_fonts"),
      path.join(outDir, "standard_fonts"),
      { recursive: true },
    );
  };
  return {
    name: "pdfjs-assets",
    writeBundle(options) {
      if (options.dir) {
        copy(options.dir);
      }
    },
  };
}

const buildCommitSha = (process.env.VERCEL_GIT_COMMIT_SHA || "").slice(0, 7);
const buildGitBranch = process.env.VERCEL_GIT_COMMIT_REF || "";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8080,
  },
  define: {
    __BUILD_COMMIT_SHA__: JSON.stringify(buildCommitSha),
    __BUILD_GIT_BRANCH__: JSON.stringify(buildGitBranch),
  },
  plugins: [
    react(),
    pdfjsAssetsPlugin(),
    prerenderLegalPages(),
    meetingBotPicture(),
    appEntryFile(),
    mode === "development" && componentTagger(),
  ].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
      "@functions": path.resolve(__dirname, "./supabase/functions"),
      "npm:zod@3.25.76": path.resolve(__dirname, "node_modules/zod"),
    },
    dedupe: ["react", "react-dom"],
  },
  build: {
    manifest: true,
    // Let Rollup split shared dependencies from the actual import graph.
    // Grouping CommonJS charts/PDF packages manually created entry-chunk cycles
    // and made export libraries load before the first page rendered.
  },
}));
