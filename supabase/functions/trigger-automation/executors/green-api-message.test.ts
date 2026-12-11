import { assertEquals } from "jsr:@std/assert@1";
import { executeGreenApiMessage } from "./green-api-message.ts";
import { fakeStepDb, withFetch } from "./step-db.test-fixture.ts";

const GREEN_LINE = {
  tenants: { data: { slug: "acme" } },
  tenant_integrations: {
    data: {
      id: "line-1",
      user_id: "user-1",
      integration_type: "green_api",
      settings: { idInstance: "11", apiTokenInstance: "tok" },
    },
    error: null,
  },
};

Deno.test("a manual phone step sends one Green API text", async () => {
  const reads: Array<string> = [];
  const { result, posts } = await withFetch({ idMessage: "m1" }, () =>
    executeGreenApiMessage(
      fakeStepDb(GREEN_LINE, reads),
      {
        message_template: "שלום {{contact_name}}",
        phone_mode: "manual",
        manual_phone: "050-123-4567",
      },
      { contact_name: "Dana" },
      "tenant-1",
    ),
  );
  assertEquals(posts[0], {
    url: "https://api.green-api.com/waInstance11/sendMessage/tok",
    body: {
      chatId: "972501234567@c.us",
      message: "שלום Dana",
      linkPreview: false,
    },
  });
  assertEquals(result.chat_id, "972501234567@c.us");
  assertEquals(result.result, { idMessage: "m1" });
  assertEquals(reads.slice(0, 2), ["tenants", "tenant_integrations"]);
});

Deno.test("a recipients list sends to each chat", async () => {
  const { result, posts } = await withFetch({ idMessage: "m2" }, () =>
    executeGreenApiMessage(
      fakeStepDb(GREEN_LINE, []),
      {
        message_template: "hi",
        recipients: [
          { type: "phone_manual", phone: "0501234567" },
          { type: "group_manual", group_id: "1203" },
        ],
      },
      {},
      "tenant-1",
    ),
  );
  assertEquals(
    posts.map((post) => post.body.chatId),
    ["972501234567@c.us", "1203@g.us"],
  );
  assertEquals(result.sent_count, 2);
});
