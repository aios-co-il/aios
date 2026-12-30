import { assertEquals, assertStringIncludes } from "jsr:@std/assert@1";
import { describe, it } from "jsr:@std/testing@1/bdd";
import {
  changeEventQuery,
  latestByCampaign,
  readCampaignChanges,
  zonedToUtc,
} from "./campaign-changes.ts";

function event(at: string, campaign: string | null, type = "AD_GROUP_AD") {
  return {
    changeEvent: {
      changeDateTime: at,
      changeResourceType: type,
      ...(campaign ? { campaign: `customers/1/campaigns/${campaign}` } : {}),
    },
  };
}

Deno.test("Israel winter time is two hours ahead of UTC", () => {
  assertEquals(
    zonedToUtc("2026-12-06 10:54:00.123456", "Asia/Jerusalem"),
    "2026-12-06T08:54:00.000Z",
  );
});

Deno.test("Israel summer time is three hours ahead of UTC", () => {
  assertEquals(
    zonedToUtc("2026-07-01 10:00:00", "Asia/Jerusalem"),
    "2026-07-01T07:00:00.000Z",
  );
});

Deno.test("an unreadable time gives null", () => {
  assertEquals(zonedToUtc("yesterday", "Asia/Jerusalem"), null);
});

Deno.test(
  "each campaign keeps its newest change and account changes are skipped",
  () => {
    const batches = [
      {
        results: [
          event("2026-12-08 11:00:00", "24476166847", "CAMPAIGN_BUDGET"),
          event("2026-12-01 09:00:00", "24476166847"),
          event("2026-12-09 12:00:00", null, "CUSTOMER_ASSET"),
        ],
      },
      { results: [event("2026-11-20 08:00:00", "44027328")] },
    ];

    assertEquals(latestByCampaign(batches, "Asia/Jerusalem"), {
      "24476166847": {
        at: "2026-12-08T09:00:00.000Z",
        type: "CAMPAIGN_BUDGET",
      },
      "44027328": { at: "2026-11-20T06:00:00.000Z", type: "AD_GROUP_AD" },
    });
  },
);

Deno.test("the query stays inside Google's 30 days and has a limit", () => {
  const query = changeEventQuery(
    new Date("2026-12-10T12:00:00Z"),
    "Asia/Jerusalem",
  );

  assertStringIncludes(query, "change_event.change_date_time >= '2026-11-11'");
  assertStringIncludes(query, "change_event.change_date_time <= '2026-12-11'");
  assertStringIncludes(query, "LIMIT 2000");
});

Deno.test("the account's own time zone is used", async () => {
  const asked: Array<string> = [];
  const search = (query: string) => {
    asked.push(query);
    return Promise.resolve(
      asked.length === 1
        ? [{ results: [{ customer: { timeZone: "America/New_York" } }] }]
        : [{ results: [event("2026-12-06 10:00:00", "7")] }],
    );
  };

  const changes = await readCampaignChanges(search);

  assertEquals(changes, {
    "7": { at: "2026-12-06T15:00:00.000Z", type: "AD_GROUP_AD" },
  });
});

/** Reads the changes at `now` and returns the change-event query that was sent. */
async function sentChangeQuery(now: string, timeZone: string) {
  const asked: Array<string> = [];

  await readCampaignChanges((query) => {
    asked.push(query);
    return Promise.resolve(
      asked.length === 1 ? [{ results: [{ customer: { timeZone } }] }] : [],
    );
  }, new Date(now));

  return asked[1];
}

describe("changeEventQuery range", () => {
  it("after midnight in Israel the range follows Israel's date", async () => {
    const query = await sentChangeQuery(
      "2026-12-23T22:25:00Z",
      "Asia/Jerusalem",
    );

    assertStringIncludes(
      query,
      "change_event.change_date_time >= '2026-11-25'",
    );
    assertStringIncludes(
      query,
      "change_event.change_date_time <= '2026-12-25'",
    );
  });

  it("an account behind UTC keeps its own date", async () => {
    const query = await sentChangeQuery(
      "2026-12-24T02:25:00Z",
      "America/New_York",
    );

    assertStringIncludes(
      query,
      "change_event.change_date_time >= '2026-11-24'",
    );
    assertStringIncludes(
      query,
      "change_event.change_date_time <= '2026-12-24'",
    );
  });
});

Deno.test("a refused read logs Google's own reason", async () => {
  const refusal = {
    code: 400,
    message: "Request contains an invalid argument.",
    details: [
      {
        errors: [
          {
            errorCode: { changeEventError: "START_DATE_TOO_OLD" },
            message: "The requested start date is too old.",
          },
        ],
      },
    ],
  };

  const lines: Array<string> = [];
  const original = console.error;
  console.error = (...parts: Array<unknown>) => lines.push(parts.join(" "));

  try {
    assertEquals(
      await readCampaignChanges(() => Promise.reject(refusal)),
      null,
    );
  } finally {
    console.error = original;
  }

  assertEquals(lines, [
    "[sync-google-ads-data] change history read failed: The requested start date is too old. (START_DATE_TOO_OLD)",
  ]);
});

Deno.test("a failed read gives null so the stored changes stay", async () => {
  const search = () => Promise.reject(new Error("PERMISSION_DENIED"));

  assertEquals(await readCampaignChanges(search), null);
});
