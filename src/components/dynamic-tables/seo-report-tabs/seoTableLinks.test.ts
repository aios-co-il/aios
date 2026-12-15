import { describe, expect, it } from "vitest";
import { readSeoTableLinks } from "./seoTableLinks";

describe("readSeoTableLinks", () => {
  it("reads the saved links and Ahrefs settings", () => {
    const links = readSeoTableLinks(
      {
        id: "seo",
        integration_settings: {
          ahrefs_project_id: 0,
          linkedGaTableId: "ga1",
          linkedGscLangFilter: "he",
          linkedGscSiteUrl: "https://example.com/",
        },
      },
      { expectedDomain: "example.com" },
    );
    expect(links.ahrefsProjectId).toBe(0);
    expect(links.savedGaTableId).toBe("ga1");
    expect(links.savedGscTableId).toBe("");
    expect(links.savedGscLangFilter).toBe("he");
    expect(links.savedGscSiteUrl).toBe("https://example.com/");
  });

  it("falls back to empty values without an SEO table", () => {
    const links = readSeoTableLinks(null, { expectedDomain: "" });
    expect(links.ahrefsMode).toBeNull();
    expect(links.targetDomain).toBe("");
    expect(links.savedGscLangFilter).toBe("all");
  });
});
