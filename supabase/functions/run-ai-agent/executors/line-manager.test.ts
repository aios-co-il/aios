import { assertEquals } from "jsr:@std/assert@1";
import { executeCreateWhatsappInstance } from "./create-whatsapp-instance.ts";
import { executorClient } from "./executor-client.test-fixture.ts";
import { executeGetWhatsappQrLink } from "./get-whatsapp-qr-link.ts";

const LINE_ID = "22222222-2222-4222-8222-222222222222";

Deno.test(
  "a caller who is not a manager opens no line and gets no scan link",
  async () => {
    const fixture = executorClient([]);

    const opened = await executeCreateWhatsappInstance(
      { displayName: "לקוח" },
      fixture.context,
    );
    const link = await executeGetWhatsappQrLink(
      { integrationId: LINE_ID },
      fixture.context,
    );

    assertEquals(typeof opened.error, "string");
    assertEquals(typeof link.error, "string");
    assertEquals(fixture.calls, []);
  },
);

const MANAGED = {
  "an owner or manager": { isManagerRole: true },
  "a team manager": { isTeamManager: true },
  "a request a manager approved": { approval: { outOfBand: true } },
};

for (const [name, caller] of Object.entries(MANAGED)) {
  Deno.test(`${name}: the line opens in the caller's own org`, async () => {
    const fixture = executorClient([{ success: true }], 200, caller);

    await executeCreateWhatsappInstance(
      { displayName: "לקוח" },
      fixture.context,
    );

    assertEquals(fixture.calls[0].body, {
      action: "create_instance",
      tenantId: "t1",
      displayName: "לקוח",
    });
  });
}
