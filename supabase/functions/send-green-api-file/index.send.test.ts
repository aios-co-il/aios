// Characterization of send-green-api-file's send: the checks before Green
// API, the upload per file kind, the saved chat row and the error answers.
// Update with: deno test -A --no-check <this file> -- --update
import { assertSnapshot } from "jsr:@std/testing@1/snapshot";

import {
  CLIENT,
  greenLine,
  GREEN_OK,
  GROUP,
  LINE,
  MEMBER,
  recipient,
  send,
  SIGNED_IN,
  superAdmin,
  TENANT,
  userSend,
} from "./recorded.test-fixture.ts";
import {
  external,
  rest,
  Status,
} from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";

const PHONE = { tenantId: TENANT, phoneNumber: "050-1234567" };

Deno.test("send-green-api-file checks before sending", async (t) => {
  await t.step("refuses a user outside the tenant", async () => {
    await assertSnapshot(
      t,
      await send([
        SIGNED_IN,
        rest("GET", "tenant_users", []),
        superAdmin(false),
      ]),
    );
  });

  await t.step("lets a super admin send", async () => {
    await assertSnapshot(
      t,
      await send([
        rest("GET", "tenant_users", []),
        superAdmin(true),
        ...userSend().filter((route) => route !== MEMBER),
      ]),
    );
  });

  await t.step("refuses when the tenant has no Green line", async () => {
    await assertSnapshot(t, await send([SIGNED_IN, MEMBER, superAdmin(false)]));
  });

  await t.step("refuses an invalid phone", async () => {
    await assertSnapshot(
      t,
      await send(userSend(), {
        fields: { tenantId: TENANT, phoneNumber: "1" },
      }),
    );
  });

  await t.step("refuses a send without a recipient", async () => {
    await assertSnapshot(
      t,
      await send(userSend(), { fields: { tenantId: TENANT } }),
    );
  });

  await t.step("sends from a named line the user may use", async () => {
    await assertSnapshot(
      t,
      await send(
        userSend(rest("POST", "rpc/report_whatsapp_sender_usable", true)),
        { fields: { ...PHONE, integrationId: LINE } },
      ),
    );
  });

  await t.step("refuses a named line the user may not use", async () => {
    await assertSnapshot(
      t,
      await send(
        userSend(rest("POST", "rpc/report_whatsapp_sender_usable", false)),
        { fields: { ...PHONE, integrationId: LINE } },
      ),
    );
  });

  await t.step("passes a client send through the client guard", async () => {
    await assertSnapshot(
      t,
      await send([recipient("client", [CLIENT]), ...userSend()], {
        fields: { ...PHONE, clientId: CLIENT },
      }),
    );
  });

  await t.step("stamps an automation send kind", async () => {
    await assertSnapshot(
      t,
      await send([recipient("client", [CLIENT]), ...userSend()], {
        fields: {
          ...PHONE,
          clientId: CLIENT,
          sendKind: "report",
          sendRef: "r-1",
        },
      }),
    );
  });
});

Deno.test("send-green-api-file upload per kind", async (t) => {
  await t.step("sends an image with its caption", async () => {
    await assertSnapshot(
      t,
      await send(userSend(), { fields: { ...PHONE, caption: "הנה" } }),
    );
  });

  await t.step("sends a video", async () => {
    await assertSnapshot(
      t,
      await send(userSend(), {
        file: { bytes: "MP4", name: "v.mp4", type: "video/mp4" },
      }),
    );
  });

  await t.step("sends a document with and without caption", async () => {
    const file = { bytes: "PDF", name: "דוח.pdf", type: "application/pdf" };
    await assertSnapshot(t, await send(userSend(), { file }));
    await assertSnapshot(
      t,
      await send(userSend(), { file, fields: { ...PHONE, caption: "חודשי" } }),
    );
  });

  await t.step("sends audio as a voice message", async () => {
    await assertSnapshot(
      t,
      await send(userSend(), {
        file: { bytes: "OGG", name: "a.ogg", type: "audio/ogg" },
        fields: { ...PHONE, caption: "שמע" },
      }),
    );
  });

  await t.step("sends any file as voice when asked", async () => {
    await assertSnapshot(
      t,
      await send(userSend(), {
        fields: { ...PHONE, fileType: "voice" },
      }),
    );
  });

  await t.step("sends to a group chat", async () => {
    await assertSnapshot(
      t,
      await send(
        userSend(
          rest("GET", "whatsapp_groups", [
            { tenant_id: TENANT, group_chat_id: "120363@g.us" },
          ]),
        ),
        { fields: { tenantId: TENANT, groupId: GROUP } },
      ),
    );
  });
});

Deno.test("send-green-api-file error answers", async (t) => {
  await t.step("answers 500 when Green API refuses", async () => {
    await assertSnapshot(
      t,
      await send([
        external("api.green-api.com", new Status(400, { error: "bad" })),
        ...userSend(),
      ]),
    );
  });

  await t.step("answers 500 when Green API refuses a voice", async () => {
    await assertSnapshot(
      t,
      await send(
        [
          external("api.green-api.com", new Status(400, { error: "bad" })),
          ...userSend(),
        ],
        { fields: { ...PHONE, fileType: "voice" } },
      ),
    );
  });

  await t.step("answers 504 when Green API times out", async () => {
    const timeout: Route = (call) => {
      if (call.url.includes("api.green-api.com")) {
        throw new DOMException("signal timed out", "TimeoutError");
      }
      return undefined;
    };
    await assertSnapshot(t, await send([timeout, ...userSend()]));
  });

  await t.step("answers 500 on another network error", async () => {
    const broken: Route = (call) => {
      if (call.url.includes("api.green-api.com")) {
        throw new TypeError("connection reset");
      }
      return undefined;
    };
    await assertSnapshot(t, await send([broken, ...userSend()]));
  });

  await t.step("still succeeds when the chat row fails", async () => {
    await assertSnapshot(
      t,
      await send([
        rest("POST", "chat_messages", new Status(500, { message: "x" })),
        ...userSend(),
      ]),
    );
  });

  await t.step("still succeeds when a voice chat row fails", async () => {
    await assertSnapshot(
      t,
      await send(
        [
          rest("POST", "chat_messages", new Status(500, { message: "x" })),
          ...userSend(),
        ],
        { fields: { ...PHONE, fileType: "voice" } },
      ),
    );
  });

  await t.step("answers 500 when a database read throws", async () => {
    await assertSnapshot(
      t,
      await send([
        rest("GET", "tenant_users", new Status(500, { message: "db down" })),
        ...userSend(),
      ]),
    );
  });
});

type Route = Parameters<typeof send>[0][number];
void greenLine;
void GREEN_OK;
