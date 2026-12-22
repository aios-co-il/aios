import { assertEquals } from "jsr:@std/assert@1";
import { scheduleCampaignToggle } from "./schedule-campaign-toggle.ts";
import { withApproval } from "./input.test-fixture.ts";

Deno.test(
  "missing approved schedule fields fail before inserting a schedule",
  async () => {
    await withApproval({ entity_id: "campaign-1" }, async (run, db) => {
      const response = await scheduleCampaignToggle(run);
      assertEquals(response.status, 400);
      assertEquals(await response.json(), {
        success: false,
        result: { error: "entity_id, entity_type and action required" },
        approval_id: "approval-1",
      });
      assertEquals(
        db.calls.some((call) =>
          call.url.pathname.endsWith("/campaign_schedules"),
        ),
        false,
      );
    });
  },
);

Deno.test(
  "approved schedule keeps defaults and serializes structured notes",
  async () => {
    await withApproval(
      {
        entity_id: 123,
        entity_type: "fb_campaign",
        run_at: "2026-12-25T10:00:00Z",
        action: "pause",
        notes: { reason: "holiday" },
      },
      async (run, db) => {
        assertEquals((await scheduleCampaignToggle(run)).status, 200);
        const body = db.calls.find((call) =>
          call.url.pathname.endsWith("/campaign_schedules"),
        )?.body;
        if (!body || typeof body !== "object" || Array.isArray(body)) {
          throw new Error("No schedule insert was recorded");
        }

        assertEquals("tenant_id" in body && body.tenant_id, "tenant-1");
        assertEquals("entity_id" in body && body.entity_id, "123");
        assertEquals("entity_type" in body && body.entity_type, "fb_campaign");
        assertEquals("run_at" in body && body.run_at, "2026-12-25T10:00:00Z");
        assertEquals("timezone" in body && body.timezone, "Asia/Jerusalem");
        assertEquals("notes" in body && body.notes, '{"reason":"holiday"}');
      },
    );
  },
);
