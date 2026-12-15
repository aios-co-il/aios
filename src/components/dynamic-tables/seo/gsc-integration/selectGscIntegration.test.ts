import { describe, expect, it } from "vitest";
import { addBrokenId, selectGscIntegration } from "./selectGscIntegration";

/** Integration row with the given id and settings. */
function own(id: string, settings: Record<string, unknown> = {}) {
  return { id, settings };
}
const fallback = { integrationId: "fb", siteUrl: "sc-domain:a.com" };

describe("selectGscIntegration", () => {
  it("uses the org fallback when the user has no connection", () => {
    const row = selectGscIntegration({
      integrations: [],
      clientId: "c1",
      resolvedFallback: fallback,
      brokenIds: new Set(),
    });
    expect(row).toMatchObject({
      id: "fb",
      _isFallback: true,
      settings: { client_sites: { c1: "sc-domain:a.com" } },
    });
  });

  it("prefers the explicitly selected connection", () => {
    const row = selectGscIntegration({
      integrations: [own("a"), own("b")],
      clientId: "c1",
      brokenIds: new Set(),
      selectedIntegrationId: "b",
    });
    expect(row.id).toBe("b");
  });

  it("skips a mapping to an unverified property and falls back", () => {
    const unverified = own("a", {
      client_sites: { c1: "x" },
      available_sites: [
        { siteUrl: "x", permissionLevel: "siteUnverifiedUser" },
      ],
    });
    const row = selectGscIntegration({
      integrations: [unverified],
      clientId: "c1",
      resolvedFallback: fallback,
      brokenIds: new Set(),
    });
    expect(row.id).toBe("fb");
  });

  it("skips broken connections", () => {
    const row = selectGscIntegration({
      integrations: [own("a"), own("b")],
      clientId: "c1",
      brokenIds: new Set(["a"]),
    });
    expect(row.id).toBe("b");
  });

  it("keeps the same set when the id is already broken", () => {
    const set = new Set(["a"]);
    expect(addBrokenId(set, "a")).toBe(set);
    expect([...addBrokenId(set, "b")]).toEqual(["a", "b"]);
  });
});
