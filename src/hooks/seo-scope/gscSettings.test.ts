import { describe, expect, it } from "vitest";
import { readGscSettings } from "./gscSettings";
import { pickLinkedSeoTables } from "./linkedTables";
import type { Json } from "@/integrations/supabase/types";

describe("stored Search Console settings", () => {
  it("retains valid neighboring site metadata and text-only client mappings", () => {
    const settings = readGscSettings({
      client_sites: {
        client: "https://example.com",
        invalid: 12,
        ["__proto__"]: "https://legacy.example",
      },
      available_sites: [
        null,
        { siteUrl: "https://example.com", permissionLevel: 12 },
        { siteUrl: "other", permissionLevel: "siteUnverifiedUser" },
      ],
      google_email: 42,
      connected_at: 0,
    });

    expect(settings.client_sites).toEqual(
      new Map([
        ["client", "https://example.com"],
        ["__proto__", "https://legacy.example"],
      ]),
    );
    expect(settings.client_sites.get("toString")).toBeUndefined();
    expect(settings.available_sites[1]).toEqual({
      siteUrl: "https://example.com",
      permissionLevel: undefined,
    });
    expect(settings.available_sites[2].permissionLevel).toBe(
      "siteUnverifiedUser",
    );
    expect(settings.google_email).toBe("42");
    expect(settings.connected_at).toBe(0);
  });

  it("does not fall through an invalid non-null client pin to another alias", () => {
    const invalid = tableWithSettings({ clientId: 12, client_id: "client" });
    const nullable = tableWithSettings({ clientId: null, client_id: "client" });

    expect(pickLinkedSeoTables([invalid], null, "client").gaTables).toEqual([]);
    expect(
      pickLinkedSeoTables([nullable], null, "client").gaTables.map(
        (table) => table.id,
      ),
    ).toEqual(["ga"]);
    expect(
      pickLinkedSeoTables(
        [invalid],
        { integration_settings: { linkedGaTableId: "ga" } },
        "client",
      ).gaTables.map((table) => table.id),
    ).toEqual(["ga"]);
  });
});

/** A table with no direct client association exercises only the stored linkage rules. */
function tableWithSettings(integration_settings: Json) {
  return {
    id: "ga",
    tenant_id: "tenant",
    name: "Analytics",
    slug: "analytics",
    integration_type: "google_analytics",
    integration_settings,
    client_id: null,
    agency_id: null,
  };
}
