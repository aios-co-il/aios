import { assertEquals } from "jsr:@std/assert@1";
import {
  buildAllLevelInsightRecords,
  buildCampaignOptimizationGoalMap,
  buildInsightRecord,
  buildResultMetricMaps,
  cachedLastMetaActivity,
  countCallLeads,
  FB_INSIGHTS_FIELD_KEYS,
  FB_INSIGHTS_FIELD_NAMES,
  FB_INSIGHTS_FIELD_TYPES,
  LEAD_ACTION_TYPES,
  latestCampaignUpdatedTime,
  resolveCampaignResultMetric,
  RESULT_KIND_LABELS,
} from "../fbInsights.ts";
import { ACTION_TYPES } from "./record-actions.test-fixture.ts";
import { recordScenario } from "./record-scenarios.test-fixture.ts";
import { graphScenario } from "./graph-scenarios.test-fixture.ts";
import expected from "./fb-insights.characterization.test-fixture.json" with { type: "json" };

/**
 * Pins what fbInsights.ts returns and logs over seeded inputs. The digests
 * were taken on develop's single-file fbInsights.ts before it was split, so
 * the split keeps every record, log line and Graph request the same.
 */

Deno.test(
  "buildInsightRecord: seeded rows match the pinned digest",
  async () => {
    const outputs = withConsole((log) =>
      Array.from({ length: expected.records }, (_, seed) => {
        const s = recordScenario(seed);
        const metrics = buildResultMetricMaps(s.adsets);
        log.push(["goals", buildCampaignOptimizationGoalMap(s.adsets)]);
        return buildInsightRecord(
          s.insight,
          s.statuses,
          s.byCampaign,
          s.goals,
          metrics,
          s.destinations,
          s.customConversions,
          s.byAdset,
        );
      }),
    );

    assertEquals(await digestOf(outputs), expected.recordDigest);
  },
);

Deno.test(
  "buildAllLevelInsightRecords: seeded accounts match the pinned digest",
  async () => {
    const realFetch = globalThis.fetch;
    const results = [];
    try {
      for (let seed = 0; seed < expected.accounts; seed++) {
        const { fetchStub, urls, args } = graphScenario(seed);
        globalThis.fetch = fetchStub as typeof fetch;
        const log: Array<unknown> = [];
        const result = await withConsoleAsync(log, () =>
          buildAllLevelInsightRecords(
            "act_1",
            "2026-11-01",
            "2026-11-09",
            "token",
            args.statuses,
            args.resultLeadTypes,
            args.goals,
            args.resultMetrics,
            args.destinations,
          ),
        );
        results.push({
          result,
          urls: urls.sort(),
          log: log.map(String).sort(),
        });
      }
    } finally {
      globalThis.fetch = realFetch;
    }

    assertEquals(await digestOf(results), expected.accountDigest);
  },
);

Deno.test(
  "fbInsights constants and small helpers match the pinned digest",
  async () => {
    const promoted = ACTION_TYPES.map((type) => ({ custom_event_type: type }));
    const helpers = {
      fields: [
        FB_INSIGHTS_FIELD_KEYS,
        FB_INSIGHTS_FIELD_NAMES,
        FB_INSIGHTS_FIELD_TYPES,
      ],
      labels: RESULT_KIND_LABELS,
      leadTypes: LEAD_ACTION_TYPES,
      metrics: [...promoted, { custom_event_type: "PURCHASE" }, null].map(
        resolveCampaignResultMetric,
      ),
      calls: ACTION_TYPES.map((type, i) => [
        countCallLeads((types) => (types.includes(type) ? i : 0)),
        countCallLeads((types) => (types.includes(type) ? i : 0), {
          includeClickFallbacks: true,
        }),
      ]),
      latest: [
        latestCampaignUpdatedTime(),
        latestCampaignUpdatedTime([
          {
            id: "a",
            name: "a",
            effective_status: "",
            configured_status: "",
            updated_time: "2026-01-02",
          },
        ]),
      ],
      cached: [
        null,
        {},
        { last_meta_activity: { at: "x" } },
        { last_meta_activity: 3 },
      ].map(cachedLastMetaActivity),
    };

    assertEquals(await digestOf(helpers), expected.helperDigest);
  },
);

/** Run `run` with console.log/error captured into the returned log. */
function withConsole<T>(run: (log: Array<unknown>) => T) {
  const log: Array<unknown> = [];
  const { log: realLog, error: realError } = console;
  console.log = (...args: Array<unknown>) => log.push(["log", args]);
  console.error = (...args: Array<unknown>) => log.push(["error", args]);
  try {
    return { result: run(log), log };
  } finally {
    console.log = realLog;
    console.error = realError;
  }
}

/** Async form of withConsole, writing into `log`. */
async function withConsoleAsync<T>(log: Array<unknown>, run: () => Promise<T>) {
  const { log: realLog, error: realError } = console;
  console.log = (...args: Array<unknown>) =>
    log.push(JSON.stringify(["log", args]));
  console.error = (...args: Array<unknown>) =>
    log.push(JSON.stringify(["error", args]));
  try {
    return await run();
  } finally {
    console.log = realLog;
    console.error = realError;
  }
}

/** sha-256 of the JSON form (Sets and Maps as arrays). */
async function digestOf(value: unknown): Promise<string> {
  const json = JSON.stringify(value, (_key, v) =>
    v instanceof Set || v instanceof Map ? [...v] : v === undefined ? "∅" : v,
  );
  const bytes = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(json),
  );
  return [...new Uint8Array(bytes)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}
