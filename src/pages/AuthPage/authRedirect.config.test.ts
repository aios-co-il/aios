import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const config = readFileSync(
  resolve(__dirname, "../../../supabase/config.toml"),
  "utf8",
);

/** One table's Auth redirect list, read as text like extension/build/extensionKey.test.ts. */
function redirectList(table: string): Array<string> {
  const start = config.indexOf(`\n[${table}]\n`);
  const end = config.indexOf("\n[", start + 1);
  const section = config.slice(start, end === -1 ? undefined : end);
  const list = /additional_redirect_urls = \[\n([\s\S]*?)\n\]/.exec(section);

  if (start === -1 || !list) {
    return [];
  }
  return [...list[1].matchAll(/^\s*"([^"]+)"/gm)].map((match) => match[1]);
}

/** Supabase Auth's glob: `**` spans separators, `*` stops at "." and "/". */
function globMatches(pattern: string, url: string): boolean {
  const source = pattern
    .split("**")
    .map((part) =>
      part
        .split("*")
        .map((text) => text.replace(/[.+?^${}()|[\]\\]/g, "\\$&"))
        .join("[^./]*"),
    )
    .join(".*");

  return new RegExp(`^${source}$`).test(url);
}

const PRODUCTION_RETURNS = [
  "https://aios.co.il/auth?type=recovery",
  "https://aios.co.il/auth",
  "https://aios.co.il/chat-invite/token",
];

describe("Production Auth redirect list", () => {
  const list = redirectList("remotes.production.auth");

  for (const url of PRODUCTION_RETURNS) {
    it(`allows ${url}, so Supabase does not fall back to site_url`, () => {
      expect(list.some((pattern) => globMatches(pattern, url))).toBe(true);
    });
  }
});
