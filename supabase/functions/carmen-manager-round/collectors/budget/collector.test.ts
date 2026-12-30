import { assert, assertEquals, assertStringIncludes } from "jsr:@std/assert@1";
import type { Json } from "../../../_shared/database.types.ts";
import type { CollectorContext } from "../types.ts";
import { createBudgetCollector } from "./collector.ts";
import {
  change,
  contextOf,
  databaseOf,
  EARLIER,
  GOOGLE_REPORT,
  NOW,
  outline,
  platformsOf,
  STAFF,
  STRANGER,
  TENANT,
  type World,
} from "./collector.test-fixture.ts";

/** One run over `world`. */
async function run(
  world: World,
  extra: Partial<CollectorContext> = {},
  rules: Json | null = null,
) {
  const { db, calls } = databaseOf(world);
  const { fetch, urls } = platformsOf(world);
  const collector = createBudgetCollector({
    fetch,
    googleEnv: () => ({
      developerToken: "dev",
      clientId: "id",
      clientSecret: "secret",
    }),
  });
  const result = await collector.collect(contextOf(db, extra, rules));
  return { result, calls, urls };
}

/** Meta answers: the earlier work plus today's changes in the first account. */
function today(...changes: Array<ReturnType<typeof change>>): World["meta"] {
  return { ...EARLIER, act_1: [...EARLIER.act_1, ...changes] };
}

const AT = "2026-12-14T08:00:00+0000";

Deno.test("a stranger's change is urgent, however small", async () => {
  const { result } = await run({
    meta: today(change(STRANGER, AT, 10000, 10500)),
  });
  assertEquals(result.candidates.map(outline), [
    ["c1", "critical", "unknown", 100, 105],
  ]);
  const [finding] = result.candidates;
  assertEquals(finding.fingerprint, "meta:act_1:700:2026-12-14");
  assertStringIncludes(finding.summary_he, "Alex Unknown");
  assertStringIncludes(finding.summary_he, "לוודא שזה אנחנו");
});

Deno.test("a known person is reported only for a large change", async () => {
  const small = await run({ meta: today(change(STAFF, AT, 10000, 12000)) });
  assertEquals(small.result.candidates, []);
  const large = await run({ meta: today(change(STAFF, AT, 10000, 14000)) });
  assertEquals(large.result.candidates.map(outline), [
    ["c1", "warning", "team", 100, 140],
  ]);
  const doubled = await run({ meta: today(change(STAFF, AT, 10000, 20000)) });
  assertEquals(doubled.result.candidates[0].severity, "critical");
});

Deno.test("steps of one day count together, small money does not", async () => {
  const { result } = await run({
    meta: today(
      change(STAFF, "2026-12-14T09:00:00+0000", 8000, 5000),
      change(STAFF, AT, 12000, 8000),
      change(STAFF, AT, 500, 1000, "701"),
    ),
  });
  assertEquals(result.candidates.map(outline), [
    ["c1", "warning", "team", 120, 50],
  ]);
  assertStringIncludes(result.candidates[0].summary_he, "ב־2 שינויים");
});

Deno.test("a stranger in several accounts today stays a stranger", async () => {
  const { result } = await run({
    meta: {
      act_1: [change(STRANGER, AT, 10000, 11000)],
      act_2: [change(STRANGER, AT, 10000, 11000)],
    },
  });
  assertEquals(result.candidates.length, 2);
  assertEquals((result.watermark as { known: object }).known, {});
});

Deno.test("a change AIOS logged is ours; another amount is not", async () => {
  const world: World = {
    meta: today(change(STRANGER, AT, 10000, 11000)),
    log: [
      {
        created_at: "2026-12-14T08:01:00Z",
        action_details: { request: { entity_id: "700", daily_budget: 110 } },
      },
    ],
  };
  const ours = await run(world);
  assertEquals(ours.result.candidates, []);
  const logRead = ours.calls.find((call) => call.path === "agent_action_log");
  assertEquals(logRead?.query.get("tenant_id"), `eq.${TENANT}`);
  const other = await run({
    ...world,
    meta: today(change(STRANGER, AT, 10000, 90000)),
  });
  assertEquals(other.result.candidates[0].evidence.doer, "unknown");
});

Deno.test("a known person stays known while an account is unread", async () => {
  const first = await run({ meta: EARLIER });
  const { result } = await run(
    { meta: { ...today(change(STAFF, AT, 10000, 11000)), act_2: 403 } },
    { watermark: first.result.watermark },
  );
  assertEquals(result.candidates, []);
  assertEquals(result.coverage.clientIds, ["c1"]);
  assertStringIncludes(result.note ?? "", "1");
  const { urls } = await run(
    { meta: EARLIER },
    { watermark: result.watermark },
  );
  assertStringIncludes(urls[0], "act_2");
});

Deno.test("older changes and billing entries raise nothing", async () => {
  const { result, calls, urls } = await run({
    meta: today(change(STRANGER, "2026-12-10T08:00:00+0000", 100, 90000), {
      actor_id: "0",
      event_time: AT,
      object_id: "1",
      extra_data: '{"new_value":5000,"currency":"ILS"}',
    }),
  });
  assertEquals(result.candidates, []);
  assertEquals(result.coverage, { complete: true, clientIds: null });
  assertEquals(calls[0].query.get("tenant_id"), `in.(${TENANT})`);
  assert(urls.every((url) => url.includes("/activities?")));
});

Deno.test(
  "a closed finding returns only when the budget moves again",
  async () => {
    const closed = [
      { fingerprint: "meta:act_1:700:2026-12-14", evidence: { to: 200 } },
    ];
    const same = await run({
      closed,
      meta: today(change(STRANGER, AT, 10000, 20000)),
    });
    assertEquals(same.result.candidates, []);
    const moved = await run({
      closed,
      meta: today(change(STRANGER, AT, 10000, 30000)),
    });
    assertEquals(moved.result.candidates.length, 1);
  },
);

Deno.test(
  "Google changes name the campaign; a member's email is known",
  async () => {
    const budget = "customers/1234567890/campaignBudgets/55";
    function changeBy(userEmail: string) {
      return {
        changeEvent: {
          changeDateTime: "2026-12-14 10:00:00",
          userEmail,
          clientType: "GOOGLE_ADS_WEB_CLIENT",
          changeResourceName: budget,
          oldResource: { campaignBudget: { amountMicros: "100000000" } },
          newResource: { campaignBudget: { amountMicros: "110000000" } },
        },
      };
    }
    const campaigns = [
      {
        customer: { timeZone: "Asia/Jerusalem", currencyCode: "ILS" },
        campaign: { id: "88", name: "חיפוש מותג", campaignBudget: budget },
      },
    ];
    const reports = [GOOGLE_REPORT];
    const member = await run({
      reports,
      google: { changes: [changeBy("dana@agency.example")], campaigns },
    });
    assertEquals(member.result.candidates, []);
    const stranger = await run({
      reports,
      google: { changes: [changeBy("x@other.example")], campaigns },
    });
    const [finding] = stranger.result.candidates;
    assertEquals(outline(finding), ["c3", "critical", "unknown", 100, 110]);
    assertEquals(finding.source_event_at, "2026-12-14T08:00:00.000Z");
    assertStringIncludes(finding.summary_he, "חיפוש מותג");
  },
);

Deno.test("rules, a one-client run and fixtures", async () => {
  const meta = today(change(STAFF, AT, 10000, 11000));
  const strict = await run(
    { meta },
    {},
    {
      manager: { budget: { min_change_pct: 5, min_change_amount: 5 } },
    },
  );
  assertEquals(strict.result.candidates.length, 1);
  const other = await run(
    { meta },
    { clientIds: ["c2"] },
    {
      manager: { budget: { min_change_pct: 5, min_change_amount: 5 } },
    },
  );
  assertEquals(other.result.candidates, []);
  const preview = await run(
    {},
    {
      fixtures: {
        budget: [
          {
            account: {
              key: "meta:act_9",
              platform: "meta",
              accountId: "act_9",
              clientId: "c9",
              clientName: "Demo",
            },
            events: [
              {
                objectId: "1",
                objectName: "Demo campaign",
                loggedIds: ["1"],
                at: NOW.toISOString(),
                from: 100,
                to: 300,
                currency: "ILS",
                lifetime: false,
                actorKey: null,
                actorName: null,
                via: null,
              },
            ],
          },
        ],
      },
    },
  );
  assertEquals(preview.urls, []);
  assertEquals(preview.result.candidates.length, 1);
  assertStringIncludes(
    preview.result.candidates[0].summary_he,
    "עלה מ־100 ל־300 ILS ליום (200%), ב-14.12 בשעה 12:00",
  );
});
