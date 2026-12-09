import {
  assertEquals,
  assertRejects,
  assertStrictEquals,
} from "jsr:@std/assert@1";
import { fakeDb } from "./fake-db.ts";
import { groupTargetFor, sendTargetFor } from "./send-target.ts";
import { CA, CB, L1, L2, T, T2 } from "./test-fixtures.ts";

const contacts = {
  clients: [
    {
      id: CA,
      tenant_id: T,
      phone: "972500000001",
      name: "א",
      contact_name: "",
    },
    { id: CB, tenant_id: T2, phone: "972500000002", name: "ב" },
  ],
  leads: [
    { id: L1, tenant_id: T, phone: "972500000003", company_name: "ליד" },
    { id: L2, tenant_id: T2, phone: "972500000004", company_name: "אחר" },
  ],
};

Deno.test("sendTargetFor", async (t) => {
  await t.step("finds a client or lead in the caller's tenants", async () => {
    const { db } = fakeDb(contacts);
    assertEquals(await sendTargetFor(db, "client", CA, [T]), {
      phone: "972500000001",
      contactName: "א",
      tenantId: T,
    });
    assertEquals(await sendTargetFor(db, "lead", L1, [T]), {
      phone: "972500000003",
      contactName: "ליד",
      tenantId: T,
    });
  });

  await t.step("finds nothing in another tenant", async () => {
    const { db } = fakeDb(contacts);
    const none = { phone: null, contactName: null, tenantId: null };
    assertEquals(await sendTargetFor(db, "client", CB, [T]), none);
    assertEquals(await sendTargetFor(db, "lead", L2, [T]), none);
  });

  await t.step("a malformed id finds nothing without a query", async () => {
    const { db, queries } = fakeDb(contacts);
    assertStrictEquals(
      (await sendTargetFor(db, "lead", "not-a-uuid", [T])).phone,
      null,
    );
    assertStrictEquals(queries.length, 0);
  });

  await t.step("a failing lookup rejects", async () => {
    const { db } = fakeDb({}, {}, { clients: new Error("db down") });
    await assertRejects(
      () => sendTargetFor(db, "client", CA, [T]),
      Error,
      "db down",
    );
  });
});

Deno.test("groupTargetFor", async (t) => {
  const groups = {
    whatsapp_groups: [
      {
        id: CA,
        tenant_id: T,
        group_name: "קבוצה",
        group_chat_id: "1@g.us",
        is_blocked: false,
      },
      { id: CB, tenant_id: T2, group_name: "אחרת", is_blocked: false },
      { id: L1, tenant_id: T, group_name: "חסומה", is_blocked: true },
    ],
  };

  await t.step("finds an unblocked group of the caller's tenant", async () => {
    const { db } = fakeDb(groups);
    assertEquals(await groupTargetFor(db, CA, T), {
      groupId: CA,
      groupChatId: "1@g.us",
      groupName: "קבוצה",
      tenantId: T,
    });
  });

  await t.step(
    "finds nothing for another tenant or a blocked group",
    async () => {
      const { db } = fakeDb(groups);
      assertEquals(await groupTargetFor(db, CB, T), null);
      assertEquals(await groupTargetFor(db, L1, T), null);
    },
  );

  await t.step("a malformed id finds nothing without a query", async () => {
    const { db, queries } = fakeDb(groups);
    assertEquals(await groupTargetFor(db, "nope", T), null);
    assertEquals(queries.length, 0);
  });
});
