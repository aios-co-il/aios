/**
 * Drafts still waiting for approval. The collector reports each again while
 * it is still useful, so the round keeps it open; a draft is dropped (and
 * auto-cleared) once a person updated the card after its first message, once
 * its own entries are on the card (an approval that landed during the run:
 * the summary and, when the draft holds one, the reported contact, so an
 * approval whose contact write failed can still be retried), or once its
 * last message is older than the lookback. A draft picked by earlier rules
 * (evidence.rules_version) has its group read again from its first message,
 * and stays only until that window is settled under the current rules, or,
 * when an approval wrote part of it, until the rest is written.
 */
import { CONTACT_ENTRY_SOURCE } from "../../../_shared/manager-round/card-contact.ts";
import { cardDraftOf } from "../../../_shared/manager-round/card-draft.ts";
import {
  FINDING_LIVE_STATUSES,
  isFindingSeverity,
} from "../../../_shared/manager-round/kinds.ts";
import type { DbClient } from "../../../_shared/supabase-clients.ts";
import { throwIf } from "../../../_shared/manager-round/db-error.ts";
import { jsonObject } from "../../../_shared/pulse/json.ts";
import type { FindingCandidate } from "../types.ts";
import { type CardEntry, lastHumanUpdate } from "./card-entries.ts";
import { GROUP_UPDATES_VERSION } from "./id.ts";
import { type GroupWatermark, LOOKBACK_DAYS } from "./watermark.ts";

const DAY_MS = 86_400_000;

export type LiveDraft = {
  candidate: FindingCandidate;
  /** evidence.window.from: the window's first counted message. */
  from: string;
  /** evidence.window.to: its last message. */
  to: string;
  groupId: string;
  /** Picked by earlier rules than GROUP_UPDATES_VERSION. */
  outdated: boolean;
};

/** The collector's live card_stale_group findings for the tenant. */
export async function loadLiveDrafts(
  db: DbClient,
  query: {
    tenantId: string;
    collectorId: string;
    clientIds: Array<string> | null;
  },
): Promise<Array<LiveDraft>> {
  const live = db
    .from("carmen_findings")
    .select(
      "kind, fingerprint, severity, client_id, agency_id, source_event_at, summary_he, evidence, owner_user_id",
    )
    .eq("tenant_id", query.tenantId)
    .eq("kind", "card_stale_group")
    .eq("collector", query.collectorId)
    .in("status", [...FINDING_LIVE_STATUSES]);
  const { data, error } = await (query.clientIds
    ? live.in("client_id", query.clientIds)
    : live);
  throwIf(error, "carmen_findings drafts");
  return (data ?? []).flatMap((row) => {
    const evidence = jsonObject(row.evidence);
    const window = jsonObject(evidence?.window);
    const from = window?.from;
    const to = window?.to;
    const groupId = evidence?.group_id;
    const severity = row.severity;
    if (
      !evidence ||
      typeof from !== "string" ||
      typeof to !== "string" ||
      typeof groupId !== "string" ||
      !isFindingSeverity(severity)
    ) {
      return [];
    }
    const candidate: FindingCandidate = {
      ...row,
      kind: "card_stale_group",
      severity,
      evidence,
    };
    const outdated = evidence.rules_version !== GROUP_UPDATES_VERSION;
    return [{ candidate, from, to, groupId, outdated }];
  });
}

/**
 * The watermark to read with: each group of a recent draft picked by earlier
 * rules goes back to that draft's first message, and no further, so what the
 * card already got from before it is not drafted twice.
 */
export function rereadOutdated(
  watermark: GroupWatermark,
  drafts: Array<LiveDraft>,
  from: Date,
): GroupWatermark {
  const groups = { ...watermark.groups };
  for (const draft of drafts) {
    const mark = groups[draft.groupId];
    if (
      draft.outdated &&
      Date.parse(draft.to) >= from.getTime() &&
      mark &&
      Date.parse(draft.from) <= Date.parse(mark.at)
    ) {
      // An empty id sorts before every message's, so the first one is read.
      groups[draft.groupId] = { at: draft.from, id: "" };
    }
  }
  return { floor: watermark.floor, groups };
}

/**
 * The drafts to report again: card not updated since, entry not on it, still
 * recent, and not of a group this run settled under newer rules, unless an
 * approval already wrote part of it.
 */
export function keptDrafts(
  drafts: Array<LiveDraft>,
  entries: Array<CardEntry>,
  now: Date,
  settledGroups: ReadonlySet<string>,
): Array<FindingCandidate> {
  const oldest = now.getTime() - LOOKBACK_DAYS * DAY_MS;
  return drafts
    .filter((draft) => {
      const clientId = draft.candidate.client_id;
      const written = entriesOnCard(draft, entries);
      return (
        Date.parse(draft.to) >= oldest &&
        !(
          draft.outdated &&
          settledGroups.has(draft.groupId) &&
          !written.includes(true)
        ) &&
        !(
          clientId &&
          lastHumanUpdate(entries, clientId) > Date.parse(draft.from)
        ) &&
        !(written.length && written.every(Boolean))
      );
    })
    .map((draft) => draft.candidate);
}

/**
 * For each entry the draft writes (its summary and, when it holds one, its
 * reported contact), whether it is already on the client's card.
 */
function entriesOnCard(
  draft: LiveDraft,
  entries: Array<CardEntry>,
): Array<boolean> {
  const own = cardDraftOf(draft.candidate.evidence);
  if (!own) {
    return [];
  }
  const wanted = [
    { source: own.source, ref: own.source_ref },
    ...(own.contact
      ? [{ source: CONTACT_ENTRY_SOURCE, ref: own.contact.source_ref }]
      : []),
  ];
  return wanted.map(({ source, ref }) =>
    entries.some(
      (entry) =>
        entry.client_id === draft.candidate.client_id &&
        entry.source === source &&
        entry.source_ref === ref,
    ),
  );
}
