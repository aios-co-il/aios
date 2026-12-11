// Characterization of send-green-api-file's send: the checks before Green
// API, the upload per file kind, and the saved chat row.
// Update with: deno test -A --no-check <this file> -- --update
import { assertSnapshot } from "jsr:@std/testing@1/snapshot";

import {
  CLIENT,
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
import { rest } from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";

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

  await t.step("sends a video with its caption", async () => {
    await assertSnapshot(
      t,
      await send(userSend(), {
        file: { bytes: "MP4", name: "v.mp4", type: "video/mp4" },
        fields: { ...PHONE, caption: "סרטון" },
      }),
    );
  });
});
