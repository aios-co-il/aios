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
        {
          phone: "0521234567",
          display_name: "פליקס כהן",
          entity_type: "campaigner",
        },
      ],
    });
    const sender = await resolveGroupSender(db, {
      tenantId: "tenant",
      authorPhone: "972521234567",
      senderName: "Felix",
      ownerPhones: ["0507677613"],
    });
    assertEquals(sender, {
      phone: "972521234567",
      knownName: "פליקס כהן",
      whatsappName: "Felix",
      role: "team",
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
      {
        tenantId: "tenant",
        authorPhone: "972521234567",
        senderName: null,
        ownerPhones: [],
      },
    );
    assertEquals(senderLabel(staff), "פליקס (972521234567)");
    assertEquals(staff.role, "team");

    const unknown = await resolveGroupSender(fakeDb({}), {
      tenantId: "tenant",
      authorPhone: "972521234567",
      senderName: "Felix",
      ownerPhones: [],
    });
    assertEquals(senderLabel(unknown), "Felix (972521234567)");
    assertEquals(unknown.role, "unknown");
  });

  await t.step("resolves a WhatsApp LID through wa_lid_map", async () => {
    const sender = await resolveGroupSender(
      fakeDb({ wa_lid_map: [{ phone: "972521234567" }] }),
      {
        tenantId: "tenant",
        authorPhone: "224686986293269",
        senderName: "Felix",
        ownerPhones: [],
      },
    );
    assertEquals(sender.phone, "972521234567");
  });

  await t.step("makes the route's own phone the owner", async () => {
    const sender = await resolveGroupSender(
      fakeDb({
        campaigners: [{ phone: "0507677613", full_name: "דוד" }],
      }),
      {
        tenantId: "tenant",
        authorPhone: "972507677613",
        senderName: "David",
        ownerPhones: ["0507677613"],
      },
    );
    assertEquals(sender.role, "owner");
  });

  await t.step("makes a client's contact a client", async () => {
    const sender = await resolveGroupSender(
      fakeDb({
        client_contacts: [{ phone: "0521234567", contact_name: "אנה" }],
      }),
      {
        tenantId: "tenant",
        authorPhone: "972521234567",
        senderName: "Anna",
        ownerPhones: ["0507677613"],
      },
    );
    assertEquals(sender.role, "client");
  });

  await t.step("says so when nothing identifies the sender", () => {
    assertEquals(
      senderLabel({
        phone: null,
        knownName: null,
        whatsappName: null,
        role: "unknown",
      }),
      "לא מזוהה",
    );
  });
});
