import { assertEquals, assertStrictEquals } from "jsr:@std/assert@1";

import { cardGaps, getClientCardGaps } from "./card-gaps.ts";
import { fakeDb } from "./fake-db.ts";
import { ctx, seed } from "./test-fixtures.ts";

const complete = {
  id: "client-1",
  name: "שיפוצי אבי",
  tenant_id: "tenant-1",
  status: "active",
  monthly_budget: 5000,
  responsible_campaigner_id: "camp-1",
  whatsapp_group_id: "group-1",
  meeting_weekday: 1,
};

Deno.test("an empty card misses every pilot field", () => {
  assertEquals(
    cardGaps(
      {
        id: "c",
        name: "x",
        monthly_budget: null,
        responsible_campaigner_id: null,
        whatsapp_group_id: null,
        meeting_weekday: null,
      },
      false,
    ),
    [
      "monthly_budget",
      "pulse_target",
      "responsible_campaigner",
      "whatsapp_group",
      "meeting_day",
    ],
  );
});

Deno.test("Sunday (0) counts as a meeting day", () => {
  assertEquals(cardGaps({ ...complete, meeting_weekday: 0 }, true), []);
});

Deno.test(
  "the report lists only clients with gaps, and a table target counts",
  async () => {
    const db = fakeDb({
      ...seed({ pulse_platform_targets: { leads: { cpl: 60 } } }),
      clients: [
        complete,
        {
          ...complete,
          id: "client-2",
          name: "בילבי",
          monthly_budget: null,
          meeting_weekday: null,
        },
        { ...complete, id: "client-3", name: "סגור", status: "inactive" },
      ],
    });
    const result = await getClientCardGaps(db, ctx(), {});
    assertStrictEquals(
      "clients_checked" in result && result.clients_checked,
      2,
    );
    const clients = "clients" in result ? result.clients : [];
    assertEquals(
      clients.map((c) => c.client_name),
      ["בילבי"],
    );
    assertEquals(clients[0].missing, [
      "monthly_budget",
      "pulse_target",
      "meeting_day",
    ]);
  },
);
