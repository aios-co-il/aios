import {
  assertEquals,
  assertMatch,
  assertNotMatch,
  assertStrictEquals,
} from "jsr:@std/assert@1";

import { client, createWorld, report } from "./world.test-fixture.ts";

// 27 December 2026: Israel is UTC+2.
const NOON = "2026-12-27T10:00:00Z";
const LATER = "2026-12-27T10:15:00Z";
const DAY_AFTER = "2026-12-28T10:05:00Z";
const TWO_DAYS = "2026-12-29T10:10:00Z";

Deno.test("only the service role may run it", async () => {
  const world = createWorld();
  assertStrictEquals((await world.run(NOON, "someone")).status, 401);
  assertEquals(world.urls, []);
});

Deno.test(
  "an unpaid account is reported once and when it runs again",
  async () => {
    const world = createWorld();
    await world.run(NOON);
    assertEquals(world.messages(), []);

    world.accounts.act_1 = { account_status: 3, disable_reason: 0 };
    await world.run(NOON);
    await world.run(LATER);
    assertStrictEquals(world.notified.length, 1);
    assertEquals(
      [world.notified[0].tenant_id, world.notified[0].chat_id],
      ["org-b", "972501234567"],
    );
    assertMatch(world.messages()[0], /נתקע: Acme\*/);
    assertMatch(world.messages()[0], /חוב פתוח/);
    assertMatch(world.messages()[0], /27\.12 בשעה 12:00/);
    assertMatch(world.messages()[0], /asset_id=1$/);

    world.accounts.act_1 = { account_status: 1 };
    await world.run(LATER);
    await world.run(LATER);
    assertStrictEquals(world.notified.length, 2);
    assertMatch(world.messages()[1], /חזר לעבוד: Acme\*/);
    assertMatch(
      world.messages()[1],
      /מ-27\.12 בשעה 12:00 עד 27\.12 בשעה 12:15/,
    );
  },
);

Deno.test("two days stuck is one message and one reminder", async () => {
  const world = createWorld();
  world.accounts.act_1 = { account_status: 2, disable_reason: 1 };
  for (const at of [NOON, LATER, DAY_AFTER, DAY_AFTER, TWO_DAYS]) {
    await world.run(at);
  }
  assertStrictEquals(world.notified.length, 2);
  assertMatch(world.messages()[0], /הושבת \(הפרת מדיניות מודעות\)/);
  assertMatch(world.messages()[1], /עדיין תקוע/);
});

Deno.test("accounts that stop together share one message", async () => {
  const world = createWorld();
  world.accounts.act_1 = {
    account_status: 1,
    spend_cap: "5000",
    amount_spent: "5000",
  };
  world.billingAds.add("act_2");
  await world.run(NOON);
  assertStrictEquals(world.notified.length, 1);
  assertMatch(world.messages()[0], /Acme[\s\S]*תקרת ההוצאה[\s\S]*Beta/);
  assertMatch(world.messages()[0], /מחכות לפרטי תשלום/);
});

Deno.test("an account two orgs watch is named once", async () => {
  const world = createWorld();
  for (const table of [
    "ad_account_watch_scopes",
    "tenant_integrations",
    "tenant_users",
  ]) {
    world.tables[table].push({ ...world.tables[table][0], tenant_id: "org-b" });
  }
  world.tables.clients.push(client("c9", "Acme", { tenant_id: "org-b" }));
  world.tables.crm_tables.push(report("c9", "act_1", { tenant_id: "org-b" }));
  world.accounts.act_1 = { account_status: 3 };
  await world.run(NOON);
  await world.run(LATER);
  assertStrictEquals(world.notified.length, 1);
  assertStrictEquals(world.messages()[0].split("Acme").length, 2);
});

Deno.test(
  "a failed payment that becomes a stop is reported again",
  async () => {
    const world = createWorld();
    world.accounts.act_1 = { account_status: 9 };
    await world.run(NOON);
    assertMatch(world.messages()[0], /תשלום נכשל בחשבון המודעות: Acme/);
    world.accounts.act_1 = { account_status: 3 };
    await world.run(LATER);
    assertStrictEquals(world.notified.length, 2);
    assertMatch(world.messages()[1], /נתקע: Acme/);
  },
);

Deno.test(
  "nothing goes out at night; the morning gets one message",
  async () => {
    const world = createWorld();
    world.accounts.act_1 = { account_status: 3 };
    world.accounts.act_2 = { account_status: 3 };
    await world.run("2026-12-27T19:00:00Z");
    world.accounts.act_2 = { account_status: 1 };
    await world.run("2026-12-28T01:00:00Z");
    assertStrictEquals(world.notified.length, 0);

    await world.run("2026-12-28T05:00:00Z");
    assertStrictEquals(world.notified.length, 1);
    assertMatch(world.messages()[0], /נתקע: Acme[\s\S]*חזר לעבוד: Beta/);
    assertMatch(world.messages()[0], /מ-27\.12 בשעה 21:00/);
  },
);

Deno.test(
  "a send that failed is repeated, one that may have left is not",
  async () => {
    const world = createWorld();
    world.accounts.act_1 = { account_status: 3 };
    world.notifyAnswer = { sent: false, status: "failed" };
    await world.run(NOON);
    world.notifyAnswer = { sent: false, status: "delivery_unknown" };
    await world.run(LATER);
    await world.run(LATER);
    assertStrictEquals(world.notified.length, 2);
  },
);

Deno.test(
  "an account that cannot be read neither alerts nor recovers",
  async () => {
    const world = createWorld();
    world.accounts.act_1 = { account_status: 3 };
    await world.run(NOON);
    delete world.accounts.act_1;
    const { body } = await world.run(LATER);
    assertStrictEquals(body.unread, 1);
    assertStrictEquals(world.notified.length, 1);
  },
);

Deno.test(
  "inactive clients, other agencies and other orgs are not watched",
  async () => {
    const world = createWorld();
    world.tables.clients.push(
      client("c3", "Former", { status: "inactive" }),
      client("c4", "Other agency", { agency_id: "agency-2" }),
      client("c5", "Other org", { tenant_id: "org-c" }),
    );
    for (const id of ["c3", "c4", "c5"]) {
      world.tables.crm_tables.push(report(id, id));
      world.accounts[`act_${id}`] = { account_status: 3 };
    }
    const { body } = await world.run(NOON);
    assertStrictEquals(body.accounts, 2);
    assertStrictEquals(world.notified.length, 0);
  },
);

Deno.test(
  "a recipient who no longer manages the org gets nothing",
  async () => {
    const world = createWorld();
    world.accounts.act_1 = { account_status: 3 };
    world.tables.tenant_users = [];
    await world.run(NOON);
    assertStrictEquals(world.notified.length, 0);
  },
);

Deno.test(
  "30 accounts take two Graph requests, without the token in a URL",
  async () => {
    const world = createWorld();
    for (let i = 0; i < 28; i++) {
      world.tables.crm_tables.push(report("c1", `9${i}`));
      world.accounts[`act_9${i}`] = { account_status: 1 };
    }
    await world.run(NOON);
    assertEquals(world.batchSizes, [50, 10]);
    assertNotMatch(world.urls.join(" "), /meta-token/);
  },
);

Deno.test(
  "a stop while a payment reminder waits for the morning is reported as a stop",
  async () => {
    const world = createWorld();
    world.accounts.act_1 = { account_status: 9 };
    await world.run("2026-12-27T18:00:00Z");
    world.tables.ad_account_watch_incidents[0].notified_at =
      "2026-12-26T19:30:00Z";
    await world.run("2026-12-27T20:00:00Z");
    assertStrictEquals(
      world.tables.ad_account_watch_incidents[0].pending,
      "reminder",
    );
    world.accounts.act_1 = { account_status: 3 };
    await world.run("2026-12-27T21:00:00Z");
    await world.run("2026-12-28T05:00:00Z");
    assertStrictEquals(world.notified.length, 2);
    assertMatch(world.messages()[1], /נתקע: Acme/);
    assertNotMatch(world.messages()[1], /עדיין/);
  },
);

Deno.test(
  "a status that changes between two reads of one run is told as it is now",
  async () => {
    const world = createWorld();
    world.tables.ad_account_watch_scopes.push({
      ...world.tables.ad_account_watch_scopes[0],
      id: "scope-2",
      agency_id: "agency-2",
    });
    world.tables.clients.push(client("c3", "Acme", { agency_id: "agency-2" }));
    world.tables.crm_tables.push(report("c3", "act_1"));
    world.accounts.act_1 = { account_status: 9 };
    world.afterBatch = () => {
      world.accounts.act_1 = { account_status: 3 };
    };
    await world.run(NOON);
    assertStrictEquals(world.notified.length, 1);
    assertMatch(world.messages()[0], /נתקע: Acme/);
  },
);

Deno.test(
  "a rejected token does not hide the accounts of another connection",
  async () => {
    const world = createWorld();
    world.tables.tenant_integrations.push({
      ...world.tables.tenant_integrations[0],
      id: "meta-2",
      api_key: "dead-token",
    });
    world.tables.crm_tables[1].integration_settings = {
      ad_account_id: "act_2",
      integration_id: "meta-2",
    };
    world.rejectedTokens.add("dead-token");
    world.accounts.act_1 = { account_status: 3 };
    const { body } = await world.run(NOON);
    assertEquals([body.unread, body.messages], [1, 1]);
    assertMatch(world.messages()[0], /Acme/);
  },
);

Deno.test("an owner taken off the report list gets nothing", async () => {
  const world = createWorld();
  world.accounts.act_1 = { account_status: 3 };
  world.tables.carmen_report_recipients = [];
  await world.run(NOON);
  assertStrictEquals(world.notified.length, 0);
});
