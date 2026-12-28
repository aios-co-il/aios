import { assert, assertEquals, assertStringIncludes } from "jsr:@std/assert@1";
import { describe, it } from "jsr:@std/testing/bdd";
import { executeGetLatestCampaignPulse } from "./get-latest-campaign-pulse.ts";
import { executorClient } from "./executor-client.test-fixture.ts";

const SNAPSHOTS = [
  snapshot("leon-client", "לקוח של לאון"),
  snapshot("other-client", "לקוח של דנה"),
];

/** A stored pulse row with one spending lead campaign. */
function snapshot(clientId: string, name: string) {
  return {
    client_id: clientId,
    tenant_id: "t1",
    calculated_at: "2026-12-08T05:07:00Z",
    data_fresh_through: "2026-12-07",
    status: "healthy",
    campaign_goal_mode: "leads",
    is_ecommerce: false,
    spend_7d: 700,
    lead_spend_7d: 700,
    ecommerce_spend_7d: 0,
    leads_7d: 10,
    cpl_7d: 70,
    cpl_change_pct: null,
    purchases_7d: 0,
    revenue_7d: 0,
    roas_7d: null,
    roas_change_pct: null,
    source: "deterministic",
    last_meta_change_at: null,
    last_meta_change_type: null,
    last_meta_change_actor: null,
    last_meta_change_object: null,
    meta_change_availability: null,
    agency_id: "dmm",
    lead_goal_status: "healthy",
    ecommerce_goal_status: null,
    last_client_call_by: null,
    flags: [],
    last_client_call_at: "2026-12-01T09:00:00Z",
    clients: { name },
    agencies: { name: "DMM" },
    campaign_breakdown: [
      {
        campaign_name: `קמפיין ${name}`,
        goal: "leads",
        platform: "meta",
        delivery_status: "active",
        status: "healthy",
        spend_7d: 700,
        outcomes_7d: 10,
        efficiency_7d: 70,
        data_fresh_through: "2026-12-07",
        last_change_at: "2026-12-04T08:00:00Z",
      },
    ],
  };
}

/** Answers each PostgREST table read like the database would. */
function pulseClient(campaigners: Array<{ id: string; full_name: string }>) {
  return executorClient(
    [],
    200,
    { surface: "whatsapp", isManagerRole: true },
    undefined,
    (url) => {
      const table = url.pathname.split("/").at(-1);
      if (table === "campaigners") {
        return campaigners;
      }
      if (table === "client_team") {
        return [{ client_id: "leon-client" }];
      }
      if (table === "campaign_pulse_snapshots") {
        return SNAPSHOTS;
      }
      if (table === "tenants") {
        return { slug: "dmm" };
      }
      return [];
    },
  );
}

describe("executeGetLatestCampaignPulse for one campaigner", () => {
  it("answers with only that campaigner's clients, campaign by campaign", async () => {
    const { calls, context } = pulseClient([{ id: "leon", full_name: "לאון" }]);

    const result = await executeGetLatestCampaignPulse(
      { campaigner_name: "לאון" },
      context,
    );

    const digest = String(
      (result as { whatsapp_digest?: string }).whatsapp_digest,
    );
    assert(digest.startsWith("*בדיקת דופק — לאון* (1 לקוחות)"));
    assertStringIncludes(digest, "*לקוח של לאון* (סוכנות: DMM)");
    assertStringIncludes(digest, "נגיעה בקמפיין: 04.12");
    assertStringIncludes(digest, "עלות לליד ₪70");
    assert(!digest.includes("לקוח של דנה"));

    const campaignerQuery = calls
      .map((call) => new URL(call.url))
      .find((url) => url.pathname.endsWith("/campaigners"));
    // Only the caller's tenant: a shared tenant's campaigners stay out (#1684).
    assertEquals(campaignerQuery?.searchParams.get("tenant_id"), "eq.t1");
    assertEquals(
      campaignerQuery?.searchParams.get("full_name"),
      "ilike.%לאון%",
    );
  });

  it("tells a scheduled task to send the digest, and a chat to answer with it", async () => {
    const { context } = pulseClient([{ id: "leon", full_name: "לאון" }]);
    async function instructionsOn(surface: string) {
      const result = await executeGetLatestCampaignPulse(
        { campaigner_name: "לאון" },
        { ...context, surface },
      );
      return String(
        (result as { instructions_to_agent?: string }).instructions_to_agent,
      );
    }

    assertStringIncludes(
      await instructionsOn("task"),
      "send_whatsapp_to_staff",
    );
    assert(
      !(await instructionsOn("whatsapp")).includes("send_whatsapp_to_staff"),
    );
  });

  it("asks which campaigner when the name matches several", async () => {
    const { context } = pulseClient([
      { id: "l1", full_name: "לאון כהן" },
      { id: "l2", full_name: "לאון לוי" },
    ]);

    const result = await executeGetLatestCampaignPulse(
      { campaigner_name: "לאון" },
      context,
    );

    assertEquals((result as { error?: string }).error, "campaigner_ambiguous");
    assertEquals((result as { candidates?: Array<string> }).candidates, [
      "לאון כהן",
      "לאון לוי",
    ]);
  });

  it("refuses an unknown campaigner instead of the whole tenant's pulse", async () => {
    const { calls, context } = pulseClient([]);

    const result = await executeGetLatestCampaignPulse(
      { campaigner_name: "אין כזה" },
      context,
    );

    assertEquals((result as { error?: string }).error, "campaigner_not_found");
    assert(
      !calls.some((call) => call.url.includes("campaign_pulse_snapshots")),
    );
  });
});
