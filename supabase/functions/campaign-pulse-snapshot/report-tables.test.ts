/**
 * The snapshot's report tables (AIO-501): switched-off tables are kept apart
 * from the active ones that feed the campaign alerts, and only their spend in
 * the last 3 full days is read.
 */
import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import { recordsClient } from "../_shared/ads-sync/campaign-records.test-fixture.ts";
import { createFakeDb } from "../_shared/ads-sync/tests/fake-postgrest.ts";
import {
  loadOffReportSpend,
  type PulseReportTable,
  splitReportTables,
} from "./report-tables.ts";

const WINDOW = { start: "2026-11-04", end: "2026-11-06" };

const ARCHI_OFF: PulseReportTable = {
  id: "t-off",
  client_id: "c1",
  name: "Archi.Salt",
  campaign_active: false,
};

type Row = { id: string; table_id: string; data: Record<string, unknown> };

/** crm_records in memory; records every table list and date bound it is asked for. */
function fakeRecords(rows: Array<Row>, failing = false) {
  const db = createFakeDb({ crm_records: rows });
  if (failing) {
    db.failures["crm_records:select"] = "connection reset";
  }
  return { client: recordsClient(db), calls: db.calls };
}

Deno.test("splitReportTables", async (t) => {
  await t.step("a switched-off table is never among the active ones", () => {
    const active = { ...ARCHI_OFF, id: "t-on", campaign_active: true };
    const legacy = { ...ARCHI_OFF, id: "t-legacy", campaign_active: null };
    const split = splitReportTables([ARCHI_OFF, active, legacy], () => true);
    assertEquals(
      split.activeByClient.get("c1")?.map((table) => table.id),
      ["t-on", "t-legacy"],
    );
    assertEquals(
      split.offByClient.get("c1")?.map((table) => table.id),
      ["t-off"],
    );
  });

  await t.step("leaves out tables the pulse does not read", () => {
    const split = splitReportTables(
      [ARCHI_OFF, { ...ARCHI_OFF, id: "t-orphan", client_id: null }],
      (table) => table.id !== "t-off",
    );
    assertEquals(split.offByClient.size, 0);
    assertEquals(split.activeByClient.size, 0);
  });
});

Deno.test("loadOffReportSpend", async (t) => {
  await t.step(
    "sums each table's spend over the last 3 full days, without today",
    async () => {
      const { client, calls } = fakeRecords([
        {
          id: "1",
          table_id: "t-off",
          data: { date: "2026-11-03", spend: 900 },
        },
        {
          id: "2",
          table_id: "t-off",
          data: { date: "2026-11-04", spend: 100 },
        },
        {
          id: "3",
          table_id: "t-off",
          data: { date: "2026-11-06", cost: 183.4 },
        },
        { id: "4", table_id: "t-off", data: { date: "2026-11-07", spend: 50 } },
      ]);

      const spend = await loadOffReportSpend(client, [ARCHI_OFF], WINDOW, []);

      assertEquals(spend, [
        {
          table_id: "t-off",
          table_name: "Archi.Salt",
          spend_3d: 283.4,
          window_start: "2026-11-04",
          window_end: "2026-11-06",
          switched_off_at: null,
          switched_off_by: null,
          switched_off_via: null,
        },
      ]);
      assertEquals(calls[0].filters.includes("table_id=in.(t-off)"), true);
      assertEquals(
        calls[0].filters.includes("data->>date=gte.2026-11-04"),
        true,
      );
    },
  );

  await t.step("a table with no spend in the window is left out", async () => {
    const { client } = fakeRecords([
      { id: "1", table_id: "t-off", data: { date: "2026-11-05", spend: 0 } },
    ]);
    assertEquals(await loadOffReportSpend(client, [ARCHI_OFF], WINDOW, []), []);
  });

  await t.step(
    "a campaign an active table also reports in the window is left out",
    async () => {
      const { client } = fakeRecords([
        // The new active report took over campaign 1 on the same account.
        {
          id: "1",
          table_id: "t-off",
          data: { date: "2026-11-05", campaign_id: "1", spend: 300 },
        },
        // Campaign 2 has no id; its name matches the active report's row.
        {
          id: "2",
          table_id: "t-off",
          data: { date: "2026-11-05", campaign_name: "KM 3", spend: 200 },
        },
        // Campaign 3 is reported by the switched-off table alone.
        {
          id: "3",
          table_id: "t-off",
          data: { date: "2026-11-06", campaign_id: "3", spend: 25 },
        },
      ]);
      const activeRecords = [
        { data: { date: "2026-11-06", campaign_id: "1", spend: 300 } },
        { data: { date: "2026-11-04", campaign_name: "KM 3", spend: 200 } },
        // Before the window: an active report that covered 3 long ago does not count.
        { data: { date: "2026-10-20", campaign_id: "3", spend: 10 } },
      ];

      const spend = await loadOffReportSpend(
        client,
        [ARCHI_OFF],
        WINDOW,
        activeRecords,
      );

      assertEquals(
        spend.map((item) => item.spend_3d),
        [25],
      );
    },
  );

  await t.step(
    "a nameless row is never covered by another nameless row",
    async () => {
      // Both would key as reportCampaignKey's "ללא שם" placeholder.
      const { client } = fakeRecords([
        { id: "1", table_id: "t-off", data: { date: "2026-11-05", spend: 40 } },
      ]);
      const activeRecords = [{ data: { date: "2026-11-05", spend: 90 } }];

      const spend = await loadOffReportSpend(
        client,
        [ARCHI_OFF],
        WINDOW,
        activeRecords,
      );

      assertEquals(
        spend.map((item) => item.spend_3d),
        [40],
      );
    },
  );

  await t.step(
    "no spend left once the active table covers every campaign",
    async () => {
      const { client } = fakeRecords([
        {
          id: "1",
          table_id: "t-off",
          data: { date: "2026-11-05", campaign_id: "1", spend: 300 },
        },
      ]);
      const activeRecords = [
        { data: { date: "2026-11-05", campaign_id: "1", spend: 300 } },
      ];
      assertEquals(
        await loadOffReportSpend(client, [ARCHI_OFF], WINDOW, activeRecords),
        [],
      );
    },
  );

  await t.step(
    "names who switched a spending table off, from their profile",
    async () => {
      const { client } = fakeRecords([
        { id: "1", table_id: "t-off", data: { date: "2026-11-05", spend: 40 } },
      ]);
      const asked: Array<Array<string>> = [];
      const named = withProfiles(client, asked, {
        data: [{ id: "u1", full_name: " אביעד ", email: "a@x.test" }],
        error: null,
      });
      const table = {
        ...ARCHI_OFF,
        campaign_active_changed_at: "2026-11-29T22:30:00Z",
        campaign_active_changed_by: "u1",
        campaign_active_changed_via: "app",
      };

      const [spend] = await loadOffReportSpend(named, [table], WINDOW, []);

      assertEquals(asked, [["u1"]]);
      assertEquals(
        [spend.switched_off_at, spend.switched_off_by, spend.switched_off_via],
        ["2026-11-29T22:30:00Z", "אביעד", "app"],
      );
    },
  );

  await t.step(
    "a failed profile read keeps the alert, without a name",
    async () => {
      const { client } = fakeRecords([
        { id: "1", table_id: "t-off", data: { date: "2026-11-05", spend: 40 } },
      ]);
      const named = withProfiles(client, [], {
        data: null,
        error: { message: "timeout" },
      });
      const table = { ...ARCHI_OFF, campaign_active_changed_by: "u1" };

      const [spend] = await loadOffReportSpend(named, [table], WINDOW, []);

      assertEquals([spend.spend_3d, spend.switched_off_by], [40, null]);
    },
  );

  await t.step("no switched-off table reads nothing", async () => {
    const { client, calls } = fakeRecords([]);
    assertEquals(await loadOffReportSpend(client, [], WINDOW, []), []);
    assertEquals(calls.length, 0);
  });

  await t.step(
    "a read error throws instead of reporting no spend",
    async () => {
      const { client } = fakeRecords([], true);
      await assertRejects(() =>
        loadOffReportSpend(client, [ARCHI_OFF], WINDOW, []),
      );
    },
  );
});

/**
 * The records client with a profiles read that answers `result` and records
 * the ids it was asked for (recordsClient serves crm_records only).
 */
function withProfiles(
  client: ReturnType<typeof recordsClient>,
  asked: Array<Array<string>>,
  result: { data: Array<Record<string, string>> | null; error: unknown },
): ReturnType<typeof recordsClient> {
  return new Proxy(client, {
    get(target, prop, receiver) {
      if (prop !== "from") {
        return Reflect.get(target, prop, receiver);
      }
      return (table: string) =>
        table === "profiles"
          ? {
              select: () => ({
                in: (_column: string, ids: Array<string>) => {
                  asked.push(ids);
                  return Promise.resolve(result);
                },
              }),
            }
          : target.from(table);
    },
  });
}
