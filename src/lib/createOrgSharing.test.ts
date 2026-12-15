import { createClient } from "@supabase/supabase-js";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Database } from "@/integrations/supabase/types";
import {
  countSelection,
  defaultSelectionFromResources,
  loadShareableResourcesForClient,
} from "./createOrgSharing";

const state = vi.hoisted(() => ({
  fetch: vi.fn<typeof fetch>(),
  rows: {} as Record<string, unknown>,
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: createClient<Database>("https://share.test", "test-key", {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: (...args) => state.fetch(...args) },
  }),
}));

beforeEach(() => {
  state.fetch.mockReset();
  state.fetch.mockImplementation(async (input) => {
    const table = new URL(String(input)).pathname.split("/").pop() ?? "";
    return Response.json(state.rows[table] ?? []);
  });
  state.rows = {
    clients: {
      id: "client-1",
      name: "Acme",
      meta_ads_account_id: "act_1",
      google_ads_account_id: null,
      ga_property_id: null,
      gsc_site_url: "https://acme.test",
      ahrefs_domain: null,
    },
    tenant_integrations: [
      integration("i-fb", "facebook_insights", null, null),
      integration("i-gads", "google_ads", "My Ads", "user-1"),
      integration("i-llm", "llm", null, null),
      integration("i-tg", "telegram", null, null),
      integration("i-zoom", "zoom", null, null),
      integration("i-x", "custom_thing", null, null),
    ],
    social_pages: [
      {
        id: "p1",
        page_name: "Acme Page",
        platform: "facebook",
        client_id: "client-1",
      },
      { id: "p2", page_name: null, platform: null, client_id: "client-2" },
    ],
    social_media_wordpress_sites: [
      {
        id: "w1",
        site_name: null,
        site_url: "https://blog.test",
        client_id: "client-1",
      },
    ],
    crm_tables: [
      {
        id: "t1",
        name: "Leads",
        integration_type: "zoom",
        client_id: "client-1",
      },
      {
        id: "t2",
        name: "Other",
        integration_type: null,
        client_id: "client-2",
      },
    ],
    automations: [
      {
        id: "a1",
        name: "Direct",
        configuration: { client_id: "client-1" },
        is_flow: false,
        active: true,
      },
      {
        id: "a2",
        name: "Steps",
        configuration: {
          steps: [{ configuration: { client_id: "client-1" } }],
          integration_id: "i-tg",
        },
        is_flow: false,
        active: true,
      },
      {
        id: "a3",
        name: "Flow",
        configuration: {},
        is_flow: true,
        active: true,
      },
      {
        id: "a4",
        name: "Unrelated",
        configuration: null,
        is_flow: true,
        active: true,
      },
    ],
    automation_flow_steps: [
      {
        automation_id: "a3",
        configuration: { client_id: "client-1", integration_id: "i-x" },
      },
      { automation_id: "a4", configuration: { client_id: "client-9" } },
    ],
  };
});

describe("loadShareableResourcesForClient", () => {
  it("lists the tenant's resources and marks the client's own", async () => {
    const resources = await loadShareableResourcesForClient(
      "client-1",
      "tenant-1",
    );

    expect(resources).toMatchSnapshot();
    const selection = defaultSelectionFromResources(resources);
    expect(selection).toEqual({
      integration_ids: expect.arrayContaining([
        "i-fb",
        "i-tg",
        "i-zoom",
        "i-x",
      ]),
      social_page_ids: ["p1"],
      wordpress_site_ids: ["w1"],
      crm_table_ids: ["t1"],
      automation_ids: ["a1", "a2", "a3"],
    });
    expect(countSelection(selection)).toBe(
      selection.integration_ids.length + 6,
    );
  });

  it("filters each read by tenant", async () => {
    await loadShareableResourcesForClient("client-1", "tenant-1");

    const urls = state.fetch.mock.calls.map(([url]) =>
      decodeURIComponent(String(url)),
    );
    expect(urls).toMatchSnapshot();
  });

  it("fails when the client is missing", async () => {
    state.rows.clients = null;

    await expect(
      loadShareableResourcesForClient("client-1", "tenant-1"),
    ).rejects.toThrow("Client not found");
  });
});

/** A tenant_integrations row. */
function integration(
  id: string,
  type: string,
  displayName: string | null,
  userId: string | null,
) {
  return {
    id,
    integration_type: type,
    display_name: displayName,
    is_active: true,
    user_id: userId,
    connection_visibility: "org",
  };
}
