/**
 * Pulse collector: each campaign exception of a client's latest pulse
 * snapshot (off its CPL/ROAS target, or spending without results) becomes a
 * finding the router sends to the client's campaigner. Deterministic, hourly,
 * read only; an exception the next snapshots no longer show is cleared.
 * fixtures.pulse replaces the snapshot read in a dry run outside Production.
 *
 * Opt-in per kind: campaign exceptions stay off WhatsApp (David, 2026-12-07)
 * until an owner turns a kind on under manager.kinds, so a tenant already in
 * a sending mode gets nothing new from this collector by itself.
 */
import type { Json } from "../../../_shared/database.types.ts";
import type { FindingKind } from "../../../_shared/manager-round/kinds.ts";
import type { ManagerSettings } from "../../../_shared/manager-round/settings.ts";
import type { Collector, CollectorContext, CollectorResult } from "../types.ts";
import { pulseFindings } from "./candidates.ts";
import { loadLatestSnapshots, type PulseSnapshot } from "./snapshots.ts";

const PULSE_KINDS: ReadonlyArray<FindingKind> = [
  "kpi_exception",
  "no_results_spend",
];

export const pulseCollector: Collector = {
  id: "pulse",
  kinds: PULSE_KINDS,
  detectorVersion: "1",
  // The pulse runs five times a day; an hourly look picks each run up.
  schedule: { cron: "25 * * * *" },
  collect: collectPulse,
};

/** The latest snapshots, then their exceptions. */
async function collectPulse(ctx: CollectorContext): Promise<CollectorResult> {
  const kinds = optedInKinds(ctx.settings);
  if (!kinds.length) {
    return {
      candidates: [],
      watermark: null,
      coverage: { complete: true, clientIds: ctx.clientIds, kinds: [] },
      note: "חריגות הדופק כבויות: אף סוג לא הופעל בהגדרות סבב המנהל",
    };
  }
  const snapshots =
    fixtureSnapshots(ctx.fixtures) ??
    (await loadLatestSnapshots(ctx.db, {
      tenantId: ctx.tenantId,
      now: ctx.now,
      clientIds: ctx.clientIds,
    }));
  return {
    candidates: pulseFindings(snapshots, ctx.now).filter((c) =>
      kinds.includes(c.kind),
    ),
    watermark: null,
    coverage: { complete: true, clientIds: ctx.clientIds, kinds },
  };
}

/** The pulse kinds an owner turned on explicitly (a kinds entry, enabled). */
export function optedInKinds(settings: ManagerSettings): Array<FindingKind> {
  return PULSE_KINDS.filter((kind) => settings.kinds[kind]?.enabled === true);
}

/** fixtures.pulse as snapshots, or null when the request has none. */
function fixtureSnapshots(fixtures: Json | null): Array<PulseSnapshot> | null {
  if (!fixtures || typeof fixtures !== "object" || Array.isArray(fixtures)) {
    return null;
  }
  const list = fixtures.pulse;
  return Array.isArray(list) ? (list as unknown as Array<PulseSnapshot>) : null;
}
