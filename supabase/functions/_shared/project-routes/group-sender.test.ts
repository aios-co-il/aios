import { assertEquals } from "jsr:@std/assert@1";
import { resolveGroupSender, senderLabel } from "./group-sender.ts";
import type { DbClient } from "../supabase-clients.ts";

/** A database fake whose tables hold the given rows; every query returns them. */
function fakeDb(tables: Record<string, Array<Record<string, unknown>>>) {
  /** One query chain on a table. */
  function builder(table: string) {
    const rows = tables[table] ?? [];
    const chain: Record<string, unknown> = {
      select: () => chain,
      eq: () => chain,
      ilike: () => chain,
      limit: () => chain,
      maybeSingle: () =>
        Promise.resolve({ data: rows[0] ?? null, error: null }),
      then: (resolve: (value: unknown) => unknown) =>
        resolve({ data: rows, error: null }),
    };
    return chain;
  }
  return { from: builder } as unknown as DbClient;
}

Deno.test("resolveGroupSender", async (t) => {
  await t.step("names the sender from Carmen's contacts", async () => {
    const db = fakeDb({
      carmen_whatsapp_identities: [
        { phone: "0521234567", display_name: "פליקס כהן" },
      ],
    });
    const sender = await resolveGroupSender(db, {
      tenantId: "tenant",
      authorPhone: "972521234567",
      senderName: "Felix",
    });
    assertEquals(sender, {
      phone: "972521234567",
      knownName: "פליקס כהן",
      whatsappName: "Felix",
    });
    assertEquals(
      senderLabel(sender),
      "פליקס כהן (972521234567, בוואטסאפ: Felix)",
    );
  });

  await t.step("falls back to staff, then to the WhatsApp name", async () => {
    const staff = await resolveGroupSender(
      fakeDb({
        campaigners: [{ phone: "+972-52-123-4567", full_name: "פליקס" }],
      }),
      { tenantId: "tenant", authorPhone: "972521234567", senderName: null },
    );
    assertEquals(senderLabel(staff), "פליקס (972521234567)");

    const unknown = await resolveGroupSender(fakeDb({}), {
      tenantId: "tenant",
      authorPhone: "972521234567",
      senderName: "Felix",
    });
    assertEquals(senderLabel(unknown), "Felix (972521234567)");
  });

  await t.step("resolves a WhatsApp LID through wa_lid_map", async () => {
    const sender = await resolveGroupSender(
      fakeDb({ wa_lid_map: [{ phone: "972521234567" }] }),
      {
        tenantId: "tenant",
        authorPhone: "224686986293269",
        senderName: "Felix",
      },
    );
    assertEquals(sender.phone, "972521234567");
  });

  await t.step("says so when nothing identifies the sender", () => {
    assertEquals(
      senderLabel({ phone: null, knownName: null, whatsappName: null }),
      "לא מזוהה",
    );
  });
});
