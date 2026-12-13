import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { buildSitemap } from "./buildSitemap";
import { sitemapCase } from "./sitemapCases.test-fixture";

describe("buildSitemap characterization", () => {
  it("builds the same columns and overlay for 2000 seeded menus", () => {
    const digests: Array<string> = [];
    for (let seed = 1; seed <= 2000; seed++) {
      const out = JSON.stringify(buildSitemap(sitemapCase(seed)));
      digests.push(createHash("sha256").update(out).digest("hex").slice(0, 12));
    }
    expect(digests.join(" ").match(/.{1,130}/g)).toMatchSnapshot();
  });
});
