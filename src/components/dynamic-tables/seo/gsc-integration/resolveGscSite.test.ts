import { describe, expect, it } from "vitest";
import { isUsableGscSite, resolveGscSite } from "./resolveGscSite";

const sites = [
  { siteUrl: "sc-domain:example.com", permissionLevel: "siteOwner" },
  { siteUrl: "https://locked.com/", permissionLevel: "siteUnverifiedUser" },
];

describe("resolveGscSite", () => {
  it("rejects a property missing from a loaded account list", () => {
    expect(isUsableGscSite("https://other.org/", sites, false)).toBe(false);
    expect(isUsableGscSite("https://other.org/", sites, true)).toBe(true);
    expect(isUsableGscSite("https://locked.com/", sites, true)).toBe(false);
  });

  it("orders pick > saved URL > client mapping > domain match", () => {
    const base = {
      availableSites: sites,
      usableSites: sites.slice(0, 1),
      isFallback: false,
      domain: "example.com",
    };
    expect(
      resolveGscSite({ ...base, selectedSite: "picked" }).effectiveSiteUrl,
    ).toBe("picked");
    expect(
      resolveGscSite({
        ...base,
        selectedSite: "",
        initialSiteUrl: "sc-domain:example.com",
      }).effectiveSiteUrl,
    ).toBe("sc-domain:example.com");
    const byDomain = resolveGscSite({
      ...base,
      selectedSite: "",
      storedClientSite: "https://locked.com/",
    });
    expect(byDomain.storedClientSiteIsUsable).toBe(false);
    expect(byDomain.matchedSite?.siteUrl).toBe("sc-domain:example.com");
    expect(byDomain.effectiveSiteUrl).toBe("sc-domain:example.com");
  });
});
