import { assertEquals } from "jsr:@std/assert@1";
import { fakeDb } from "../fake-db.ts";
import { executeSendTemplateToContact } from "./send-to-contact.ts";
import type { SentMessage } from "./sent-message.ts";

const T = "tenant-1";
const template = {
  id: "tpl",
  tenant_id: T,
  name: "Hello",
  channel: "email",
  subject: "שלום {{contact_name}}",
  body_text: "היי {{contact_name}}",
  body_html: null,
  html_mode: false,
  attachments: [],
  media_url: null,
  archived_at: null,
};

async function run(data: Record<string, unknown>) {
  const { db, writes } = fakeDb({
    message_templates: [template],
    broadcasts: [
      {
        id: "b1",
        tenant_id: T,
        origin: "automation",
        automation_id: "auto",
        automation_step_key: "contact:tpl",
      },
    ],
  });
  const queued: Array<SentMessage> = [];
  const response = await executeSendTemplateToContact(
    db,
    { template_id: "tpl" },
    data,
    T,
    {
      automationId: "auto",
      resolveOwnerId: async () => "owner",
      resolveEmailFrom: async () => ({ fromEmail: "a@x.co", fromName: null }),
      enqueue: async () => ({ total: 0 }),
      onQueued: (message) => queued.push(message),
    },
  );
  const recipients = writes.filter((w) => w.table === "broadcast_recipients");
  return { response, queued, recipients: recipients.length };
}

Deno.test(
  "a queued message is handed over, not put in the response",
  async () => {
    const { response, queued, recipients } = await run({
      contact_name: "דנה",
      email: "dana@b.test",
    });
    assertEquals(recipients, 1);
    assertEquals(queued, [
      { channel: "email", subject: "שלום דנה", text: "היי דנה" },
    ]);
    assertEquals(response, {
      success: true,
      queued: true,
      broadcast_id: "b1",
      channel: "email",
    });
  },
);

Deno.test("a skipped contact hands over nothing", async () => {
  const { response, queued, recipients } = await run({ phone: "0501234567" });
  assertEquals(response, { success: true, skipped: "no_email" });
  assertEquals([queued.length, recipients], [0, 0]);
});
