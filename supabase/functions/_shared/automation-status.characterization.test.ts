// Characterization of automation-status: every export is called with 4,000
// seeded inputs (strings with and without a kind prefix, "any", empty and
// missing values, odd shapes), and the results, including the objects the
// apply* helpers change in place, are hashed into one digest. The digest was
// taken on the single-file automation-status.ts before it was split into
// topic files; a refactor that keeps it keeps the behaviour.
import { assertEquals } from "jsr:@std/assert@1";

import * as status from "./automation-status.ts";
import { pick, rng } from "./testing/seeded.ts";

const DIGEST =
  "db4637046325c18e2d874acd2b10a5aa7ef13a5e6be6a6ce9e8fe506a70f15f5";

type Rnd = () => number;

const VALUES = [
  "new",
  "won",
  "any",
  "",
  "done",
  "active",
  "campaign_live",
  "a:b",
  "pipeline_stage:won",
  "response_status:new",
  "task_status:done",
  "client_status:active",
  "onboarding_status:campaign_live",
  "bogus_kind:x",
  ":lead",
  "pipeline_stage:",
];
const KINDS = [
  "response_status",
  "pipeline_stage",
  "task_status",
  "client_status",
  "onboarding_status",
  "other",
  "",
  null,
  undefined,
];
const TRIGGERS = [
  "lead_status_changed",
  "task_status_changed",
  "client_status_changed",
  "onboarding_status_changed",
  "lead_created",
  "",
  null,
  undefined,
];
const ENTITIES = ["task", "client", "lead", undefined, ""];

function maybe<T>(rnd: Rnd, values: ReadonlyArray<T>) {
  return rnd() < 0.3 ? undefined : pick(rnd, values);
}

function filterSource(rnd: Rnd) {
  if (rnd() < 0.1) {
    return pick(rnd, [null, undefined]);
  }
  const list = () =>
    pick(rnd, [
      undefined,
      "not-a-list",
      [],
      [{ value: pick(rnd, VALUES), kind: pick(rnd, KINDS) }, 7, null],
      [{ value: "any" }, { value: pick(rnd, VALUES) }, { kind: "x" }],
    ]);
  return {
    filter_statuses: list(),
    new_statuses: list(),
    filter_status: maybe(rnd, VALUES),
    filter_status_kind: maybe(rnd, KINDS),
    new_status: maybe(rnd, VALUES),
    status_kind: maybe(rnd, KINDS),
  };
}

function eventData(rnd: Rnd) {
  return {
    status: maybe(rnd, VALUES),
    new_status: maybe(rnd, VALUES),
    status_kind: maybe(rnd, KINDS),
  };
}

function record(rnd: Rnd) {
  return pick(rnd, [
    null,
    undefined,
    { id: "r1", lead_id: "l1" },
    { task_id: "t1", client_id: 5 },
    { id: "", client_id: "c1", lead_id: "l2" },
    { id: 9 },
  ]);
}

/** Every export's results for one seed. */
function outputs(seed: number): unknown {
  const rnd = rng(seed);
  const v = () => pick(rnd, VALUES);
  const conditions: Record<string, unknown> = { new_status: "x", keep: 1 };
  const conditions2: Record<string, unknown> = { status_kind: "y" };
  const configuration: Record<string, unknown> = { status_field: "old" };
  status.applyTriggerStatusFilters(
    conditions,
    pick(rnd, [null, undefined, [], [v(), v()], [v(), "any", v()]]),
  );
  status.applyTriggerStatusCondition(conditions2, maybe(rnd, VALUES));
  status.applyStatusActionFields(configuration, maybe(rnd, VALUES));
  const options = Array.from({ length: Math.floor(rnd() * 4) }, () => ({
    kind: pick(rnd, status.AUTOMATION_STATUS_KINDS),
    value: v(),
  }));
  const triggers = Array.from({ length: Math.floor(rnd() * 4) }, () =>
    pick(rnd, TRIGGERS),
  );
  const source = filterSource(rnd);
  const data = eventData(rnd);
  const trigger = pick(rnd, TRIGGERS);
  const entity = pick(rnd, ENTITIES);
  return {
    constants: [
      status.AUTOMATION_STATUS_KINDS,
      status.STATUS_CHANGE_TRIGGERS,
      status.TASK_STATUS_OPTIONS,
      status.CLIENT_STATUS_OPTIONS,
      status.ONBOARDING_STATUS_OPTIONS,
    ],
    isKind: status.isAutomationStatusKind(pick(rnd, [...KINDS, 3, {}])),
    encode: status.encodeStatusSelection(
      pick(rnd, status.AUTOMATION_STATUS_KINDS),
      v(),
    ),
    decode: status.decodeStatusSelection(maybe(rnd, VALUES)),
    resolveStored: status.resolveStoredStatusSelection(v(), options),
    scope: status.triggerScope(trigger),
    scopes: status.scopesForTriggers(triggers),
    implied: status.impliedStatusKind(trigger),
    triggerTypes: status.readTriggerTypes({
      trigger_type: maybe(rnd, TRIGGERS),
      configuration: pick(rnd, [
        null,
        undefined,
        {},
        { trigger_types: triggers },
        { trigger_types: [0, "", null] },
        { trigger_types: "x" },
      ]),
    }),
    filters: status.readStatusFilters(source),
    filterMatches: status.statusFilterMatches(
      maybe(rnd, VALUES),
      maybe(rnd, KINDS),
      data,
    ),
    filtersMatch: status.statusFiltersMatch(
      pick(rnd, [null, undefined, status.readStatusFilters(source)]),
      data,
    ),
    storedFilters: status.encodeStoredTriggerFilters(source),
    storedTrigger: status.encodeStoredTriggerStatus(
      pick(rnd, [
        null,
        undefined,
        { new_status: maybe(rnd, VALUES), status_kind: maybe(rnd, KINDS) },
      ]),
    ),
    storedAction: status.encodeStoredActionStatus(
      pick(rnd, [
        null,
        undefined,
        { status: maybe(rnd, VALUES), status_field: maybe(rnd, KINDS), entity },
      ]),
    ),
    columns: status.leadStatusUpdateColumns(maybe(rnd, KINDS), v()),
    recordId: status.resolveStatusRecordId(entity, record(rnd)),
    table: status.statusUpdateTable(entity),
    changed: status.buildLeadStatusChangedData({
      id: "lead-1",
      kind: pick(rnd, ["response_status", "pipeline_stage"] as const),
      newStatus: v(),
      oldStatus: maybe(rnd, VALUES),
      contact_name: maybe(rnd, ["Dana", "", null]),
      company_name: maybe(rnd, ["Acme", null]),
      phone: maybe(rnd, ["050", null]),
      email: maybe(rnd, ["d@x.test", null]),
      agency_id: maybe(rnd, ["ag", null, ""]),
      sales_person_id: maybe(rnd, ["sp", null]),
      tenant_id: maybe(rnd, ["t1", null, ""]),
      agency_name: maybe(rnd, ["Agency", null, ""]),
    }),
    conditions,
    conditions2,
    configuration,
  };
}

/** Hex SHA-256 of the text. */
async function sha256(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(hash)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

Deno.test("automation-status keeps every export's results", async () => {
  const lines: Array<string> = [];
  for (let i = 1; i <= 4000; i++) {
    lines.push(JSON.stringify(outputs(i * 7919)));
  }
  assertEquals(await sha256(lines.join("\n")), DIGEST);
});
