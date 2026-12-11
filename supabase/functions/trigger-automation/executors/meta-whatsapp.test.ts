import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import { executeMetaWhatsappMessage } from "./meta-whatsapp.ts";
import {
  fakeStepDb,
  type StepWorld,
  withFetch,
} from "./step-db.test-fixture.ts";

/** Runs the step with fetch stubbed; returns the result, reads and posts. */
async function run(world: StepWorld, config: Record<string, unknown>) {
  const reads: Array<string> = [];
  const { result, posts } = await withFetch({ id: "wamid" }, () =>
    executeMetaWhatsappMessage(
      fakeStepDb(world, reads),
      config,
      { phone: "972501234567", contact_name: "Dana", lead_id: "lead-1" },
      "tenant-1",
    ),
  );
  return { result, reads, posts };
}

const OWN_INTEGRATION = {
  tenants: { data: { slug: "acme" } },
  tenant_integrations: {
    data: [{ id: "int-1", tenant_id: "tenant-1", user_id: "user-1" }],
    error: null,
  },
  clients: { data: [], error: null },
};

Deno.test(
  "a template step posts the resolved template to send-meta",
  async () => {
    const { result, reads, posts } = await run(OWN_INTEGRATION, {
      send_mode: "template",
      template_name: "welcome",
      template_variables: ["{{contact_name}}"],
    });
    assertEquals(reads.slice(0, 2), ["tenants", "tenant_integrations"]);
    assertEquals(posts.length, 1);
    assertEquals(
      posts[0].url.endsWith("/functions/v1/send-meta-whatsapp-message"),
      true,
    );
    assertEquals(posts[0].body, {
      tenantId: "tenant-1",
      integrationId: "int-1",
      senderUserId: "user-1",
      phoneNumber: "972501234567",
      clientId: null,
      leadId: "lead-1",
      template: {
        name: "welcome",
        language: "he",
        components: [
          { type: "body", parameters: [{ type: "text", text: "Dana" }] },
        ],
      },
    });
    assertEquals(result.send_mode, "template");
    assertEquals(result.result, { id: "wamid" });
  },
);

Deno.test("a connection not shared with the tenant sends nothing", async () => {
  await assertRejects(
    () =>
      run(
        {
          ...OWN_INTEGRATION,
          tenant_integrations: {
            data: [{ id: "int-2", tenant_id: "other", user_id: "u" }],
            error: null,
          },
          "rpc:tenant_can_use_integration": { data: false, error: null },
        },
        { message_template: "hi" },
      ),
    Error,
    "חיבור Meta WhatsApp לא שותף עם הארגון הזה",
  );
});
