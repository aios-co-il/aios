import {
  assert,
  assertEquals,
  assertRejects,
  assertThrows,
} from "jsr:@std/assert@1";
import { describe, it } from "jsr:@std/testing/bdd";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import type { Database } from "../../_shared/database.types.ts";
import { executeGetLatestCampaignPulse } from "../executors/get-latest-campaign-pulse.ts";
import { executorClient } from "../executors/executor-client.test-fixture.ts";
import { tenantGuardedClient, type TenantGuardScope } from "./tenant-guard.ts";

// The two-org case of the #1684 leak: MarketingCaptain shares one agency
// (DMM-MC) and its clients with DMM, and keeps promo and its own agency.
const DMM = "dmm-tenant";
const MC = "mc-tenant";
const DMM_SCOPE: TenantGuardScope = {
  tenantId: DMM,
  sharedAgencies: [{ sourceTenantId: MC, agencyId: "dmm-mc" }],
  sharedClients: [{ sourceTenantId: MC, clientId: "dentiq" }],
};
const ALONE: TenantGuardScope = {
  tenantId: DMM,
  sharedAgencies: [],
  sharedClients: [],
};

/** A guarded client whose requests are recorded and answered with []. */
function recordingClient(scope: TenantGuardScope) {
  const urls: Array<URL> = [];
  const db = createClient<Database>("https://example.supabase.co", "test-key", {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        urls.push(new URL(new Request(input, init).url));
        return Promise.resolve(
          new Response("[]", {
            headers: { "Content-Type": "application/json" },
          }),
        );
      },
    },
  });
  return { db: tenantGuardedClient(db, scope), urls };
}

describe("tenantGuardedClient", () => {
  it("narrows a read that forgot its tenant filter to the caller's tenant", async () => {
    const { db, urls } = recordingClient(ALONE);

    await db.from("campaign_pulse_snapshots").select("client_id");

    assertEquals(urls[0].searchParams.get("tenant_id"), `eq.${DMM}`);
  });

  it("opens only the shared agency of a partner, never its other agencies", async () => {
    const { db, urls } = recordingClient(DMM_SCOPE);

    await db.from("clients").select("id, name");

    const filter = urls[0].searchParams.get("or") ?? "";
    assertEquals(
      filter,
      `(tenant_id.eq.${DMM},and(tenant_id.eq.${MC},agency_id.in.(dmm-mc)))`,
    );
    assert(!filter.includes("promo"));
  });

  it("opens a partner's rows of a table keyed by client only for the shared clients", async () => {
    const { db, urls } = recordingClient(DMM_SCOPE);

    await db.from("client_updates").select("*");

    assertEquals(
      urls[0].searchParams.get("or"),
      `(tenant_id.eq.${DMM},and(tenant_id.eq.${MC},client_id.in.(dentiq)))`,
    );
  });

  it("keeps the caller's own tenant filter when a tool also asks for another tenant", async () => {
    const { db, urls } = recordingClient(ALONE);

    await db
      .from("campaign_pulse_snapshots")
      .select("*")
      .in("tenant_id", [DMM, MC]);

    const filters = urls[0].searchParams.getAll("tenant_id");
    assertEquals(filters.sort(), [`eq.${DMM}`, `in.(${DMM},${MC})`].sort());
  });

  it("narrows updates and deletes, and leaves tables without tenant_id alone", async () => {
    const { db, urls } = recordingClient(ALONE);

    await db.from("tasks").update({ title: "x" }).eq("id", "task-1");
    await db.from("tasks").delete().eq("id", "task-1");
    await db.from("tenants").select("id");

    assertEquals(urls[0].searchParams.get("tenant_id"), `eq.${DMM}`);
    assertEquals(urls[1].searchParams.get("tenant_id"), `eq.${DMM}`);
    assertEquals(urls[2].searchParams.get("tenant_id"), null);
  });

  it("refuses to write a row of another tenant, except a shared client's", () => {
    const { db } = recordingClient(DMM_SCOPE);

    assertThrows(() =>
      db
        .from("tasks")
        .insert({ tenant_id: MC, title: "x", client_id: "promo-client" }),
    );
    db.from("tasks").insert({ tenant_id: MC, title: "x", client_id: "dentiq" });
    db.from("tasks").insert({ tenant_id: DMM, title: "x" });
  });

  it("reads the tenantless global skills next to the tenant's own", async () => {
    const { db, urls } = recordingClient(ALONE);

    await db.from("ai_skills").select("*");

    assertEquals(
      urls[0].searchParams.get("or"),
      `(tenant_id.eq.${DMM},tenant_id.is.null)`,
    );
  });
});

describe("Carmen's pulse through the guard", () => {
  it("sends every tenant-table read of the pulse with the caller's tenant filter", async () => {
    const { calls, context } = executorClient([], 200, {}, undefined, () => []);
    const guarded = {
      ...context,
      supabase: tenantGuardedClient(context.supabase, ALONE),
    };

    await executeGetLatestCampaignPulse({}, guarded).catch(() => null);

    const tenantReads = calls
      .map((call) => new URL(call.url))
      .filter((url) => /campaign_pulse_snapshots|clients$/.test(url.pathname));
    assert(tenantReads.length > 0);
    for (const url of tenantReads) {
      assert(
        url.searchParams.getAll("tenant_id").includes(`eq.${DMM}`),
        `${url.pathname} read without the caller's tenant`,
      );
    }
  });

  it("rejects a write to another tenant inside a tool instead of sending it", async () => {
    const { db, urls } = recordingClient(ALONE);

    await assertRejects(async () => {
      await db.from("client_updates").insert({ tenant_id: MC, client_id: "x" });
    });
    assertEquals(urls.length, 0);
  });
});
