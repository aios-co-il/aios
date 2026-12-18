import { assertStrictEquals } from "jsr:@std/assert@1";
import {
  pickNotifyDelivery,
  resolveCarmenNotifyTarget,
} from "./carmen-notify-target.ts";

const PARTNER = "972500000003";

Deno.test(
  "notify routing accepts international dialing prefixes",
  async (t) => {
    for (const [raw, phone] of [
      ["00972500000003", PARTNER],
      ["00442079460018", "442079460018"],
    ]) {
      await t.step(raw, () => {
        const target = resolveCarmenNotifyTarget({
          sessions: [],
          staff: [{ phone: raw, full_name: "Manager", role: "owner" }],
        });
        const session = { chat_id: `${phone}@c.us`, phone };
        const delivery = pickNotifyDelivery([session], target);

        assertStrictEquals(target.source, "tenant_staff_phone");
        assertStrictEquals(target.phone, phone);
        assertStrictEquals(target.chatId, phone);
        assertStrictEquals(delivery.matchedSession, session);
        assertStrictEquals(delivery.chatId, session.chat_id);
        assertStrictEquals(delivery.phoneNumber, phone);
      });
    }
  },
);

Deno.test("private delivery rejects truncated phone suffixes", async (t) => {
  for (const suffix of ["0000003", "500000003"]) {
    await t.step(suffix, () => {
      const session = {
        chat_id: "972551234567@c.us",
        phone: suffix,
        automation_id: "automation",
        connection_user_id: "connection",
      };
      const delivery = pickNotifyDelivery([session], {
        phone: PARTNER,
        chatId: PARTNER,
      });
      const matches = suffix.length === 9;

      assertStrictEquals(delivery.matchedSession, matches ? session : null);
      assertStrictEquals(delivery.chatId, matches ? session.chat_id : PARTNER);
      assertStrictEquals(delivery.phoneNumber, matches ? suffix : PARTNER);
      assertStrictEquals(delivery.bridgeSession, session);
    });
  }
});

Deno.test("resolveCarmenNotifyTarget with a report list", async (t) => {
  await t.step(
    "a report recipient with no session still gets a private notify, named from the list",
    () => {
      const result = resolveCarmenNotifyTarget({
        reportRecipients: [
          { phone: PARTNER, name: "Partner", source: "configured" },
        ],
        sessions: [],
        staff: [],
      });

      assertStrictEquals(result.source, "report_recipient");
      assertStrictEquals(result.chatId, PARTNER);
      assertStrictEquals(result.contactName, "Partner");
    },
  );

  await t.step("a staff card names the recipient before the list does", () => {
    const result = resolveCarmenNotifyTarget({
      reportRecipients: [
        { phone: PARTNER, name: "Listed name", source: "configured" },
      ],
      sessions: [],
      staff: [{ phone: "0500000003", full_name: "Card name", role: null }],
    });

    assertStrictEquals(result.source, "report_recipient");
    assertStrictEquals(result.contactName, "Card name");
  });
});
