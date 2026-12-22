/**
 * Group updates to the client card (AIO-254). Daily at 19:30
 * Israel time (a slot of the round, never replayed), for each WhatsApp group
 * linked to exactly one client: when the group had at least three
 * substantive messages since its watermark and since a person last updated
 * the card, one metered model call decides whether it holds a card
 * event (digest.ts) and drafts one card line. Without a usable answer nothing
 * is drafted and the group is read again on the next run. A material digest
 * becomes a card_stale_group finding holding the draft; an approval
 * ("אשר <code>") or, in team mode with card_write on, Carmen writes it. An
 * immaterial one only advances the watermark. Groups only, from the monitored
 * lines (the tenant's Carmen line included, AIO-515); another tenant's copy is
 * never read, and a group shared across tenants is read by one of them.
 */
import type {
  Collector,
  CollectorContext,
  CollectorResult,
  FindingCandidate,
} from "../types.ts";
import {
  type CardEntry,
  startOfToday,
  WEEKLY_UPDATE_DAYS,
} from "./card-entries.ts";
import { draftCandidate } from "./candidate.ts";
import { gateWindow, uncovered, type WindowAction } from "./gate.ts";
import { GROUP_UPDATES_COLLECTOR, GROUP_UPDATES_VERSION } from "./id.ts";
import { keptDrafts, type LiveDraft, rereadOutdated } from "./live-drafts.ts";
import { type GroupUpdateSources, groupUpdateSources } from "./sources.ts";
import { digestWindows, type WindowDigest } from "./summarize.ts";
import {
  advance,
  type GroupMark,
  parseWatermark,
  readFrom,
  watermarkJson,
} from "./watermark.ts";
import { type GroupWindow, groupWindows } from "./windows.ts";

const DAY_MS = 86_400_000;

export const groupUpdatesCollector: Collector = {
  id: GROUP_UPDATES_COLLECTOR,
  kinds: ["card_stale_group"],
  detectorVersion: GROUP_UPDATES_VERSION,
  schedule: { cron: "30 19 * * *" },
  // Every run reports each draft that is still useful, so one miss means the
  // card caught up or the draft grew too old.
  clearAfterMisses: 1,
  collect: (ctx) => collectGroupUpdates(ctx, groupUpdateSources(ctx)),
};

/** Windows, gate, digests, then the drafts and the advanced watermark. */
export async function collectGroupUpdates(
  ctx: CollectorContext,
  sources: GroupUpdateSources,
): Promise<CollectorResult> {
  const watermark = parseWatermark(ctx.watermark, ctx.since);
  const from = readFrom(watermark, ctx.now);
  const [lines, staff, drafts] = await Promise.all([
    sources.lines(),
    sources.staff(),
    sources.liveDrafts(),
  ]);
  const histories = await sources.histories(from, lines);
  const windows = groupWindows(
    histories,
    rereadOutdated(watermark, drafts, from),
    from,
    staff,
  );
  const entries = await cardEntries(sources, windows, drafts, from, ctx.now);
  const gated = windows
    .map((window) => uncovered(window, entries))
    .map((window) => ({ window, action: gateWindow(window) }));
  const { digests, llm } = await digestWindows(
    gated.filter((g) => g.action === "digest").map((g) => g.window),
    entries,
    sources.summarize,
    { budget: ctx.budget, now: ctx.now },
  );
  const undigested =
    gated.filter((g) => g.action === "digest").length - digests.length;
  const settled = marks(gated, digests);
  return {
    candidates: candidates(
      digests,
      keptDrafts(drafts, entries, ctx.now, new Set(Object.keys(settled))),
    ),
    watermark: watermarkJson(advance(watermark, settled, ctx.now), [
      ...new Set([...lines.green, ...lines.carmen]),
    ]),
    coverage: { complete: true, clientIds: ctx.clientIds },
    llm,
    // Groups left for the next run, so a run without a model never looks quiet.
    ...(undigested ? { note: `undigested_groups:${undigested}` } : {}),
  };
}

/** The card entries of every client in play, from the oldest point compared. */
function cardEntries(
  sources: GroupUpdateSources,
  windows: Array<GroupWindow>,
  drafts: Array<LiveDraft>,
  from: Date,
  now: Date,
): Promise<Array<CardEntry>> {
  const clientIds = [
    ...new Set([
      ...windows.map((window) => window.clientId),
      ...drafts.flatMap((draft) => draft.candidate.client_id ?? []),
    ]),
  ];
  const since = Math.min(
    from.getTime() - WEEKLY_UPDATE_DAYS * DAY_MS,
    startOfToday(now).getTime(),
    ...drafts.map((draft) => Date.parse(draft.from)),
  );
  return sources.cardEntries(clientIds, new Date(since));
}

/**
 * The new drafts, then the live drafts still useful. A window digested again
 * (a run that ended before its watermark was stored) keeps its fingerprint,
 * so its new draft replaces the old one instead of adding an overlapping one.
 */
function candidates(
  digests: Array<WindowDigest>,
  kept: Array<FindingCandidate>,
): Array<FindingCandidate> {
  const fresh = digests.filter((d) => d.digest.material).map(draftCandidate);
  const replaced = new Set(fresh.map((candidate) => candidate.fingerprint));
  return [
    ...fresh,
    ...kept.filter((candidate) => !replaced.has(candidate.fingerprint)),
  ];
}

/**
 * Each window that was digested or found covered moves to its last message;
 * one the model gave no answer for stays, so the next run reads it again.
 */
function marks(
  gated: Array<{ window: GroupWindow; action: WindowAction }>,
  digests: Array<WindowDigest>,
): Record<string, GroupMark> {
  const digested = new Set(digests.map((d) => d.window));
  return Object.fromEntries(
    gated
      .filter((g) => g.action === "advance" || digested.has(g.window))
      .map((g) => [g.window.groupId, g.window.last]),
  );
}
