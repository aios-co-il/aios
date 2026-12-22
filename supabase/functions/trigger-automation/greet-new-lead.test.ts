import { assertEquals, assertStringIncludes } from "jsr:@std/assert@1";
import { guardDb } from "../_shared/client-send/fake-guard-db.ts";
import { withConsoleErrors } from "../_shared/testing/console-errors.ts";
import { greetNewLead } from "./greet-new-lead.ts";

const LEAD = "33333333-3333-4333-8333-333333333333";
const { db } = guardDb();

Deno.test("greetNewLead", async (t) => {
  const greeted: Array<unknown> = [];
  function send(_db: unknown, event: unknown) {
    greeted.push(event);
    return Promise.resolve("sent" as const);
  }

  await t.step(
    "greets the lead of a lead_created event, in its org",
    async () => {
      const data = { lead_id: LEAD };
      await greetNewLead(
        db,
        { trigger_type: "lead_created", data },
        "org",
        true,
        send,
      );
      assertEquals(greeted.splice(0), [{ tenantId: "org", leadId: LEAD }]);
    },
  );

  await t.step(
    "skips other events, tests and events with no lead",
    async () => {
      const data = { lead_id: LEAD };
      const event = "lead_created";
      await greetNewLead(
        db,
        { trigger_type: "lead_updated", data },
        "org",
        true,
        send,
      );
      await greetNewLead(
        db,
        { automationId: "a", trigger_type: event, data },
        "org",
        true,
        send,
      );
      await greetNewLead(
        db,
        { trigger_type: event, data: {} },
        "org",
        true,
        send,
      );
      assertEquals(greeted, []);
    },
  );

  await t.step("skips an event a signed-in user posted", async () => {
    const data = { lead_id: LEAD };
    const event = { trigger_type: "lead_created", data };
    await greetNewLead(db, event, "org", false, send);
    assertEquals(greeted, []);
  });

  await t.step(
    "a failure is logged and does not stop the automations",
    async () => {
      const { logged } = await withConsoleErrors(() =>
        greetNewLead(
          db,
          { trigger_type: "lead_created", data: { id: LEAD } },
          "org",
          true,
          () => Promise.reject(new Error("db down")),
        ),
      );
      assertStringIncludes(logged, "first message failed");
    },
  );
});
