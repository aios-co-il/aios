/**
 * The morning brief's content: decisions, the client-card drafts waiting for
 * approval (one counted line with a link, never one line each), team load and
 * the last day's activity.
 */
import { isFindingKind } from "../../_shared/manager-round/kinds.ts";
import { isSendingMode, kindMode } from "../../_shared/manager-round/modes.ts";
import type { ManagerSettings } from "../../_shared/manager-round/settings.ts";
import { writingKinds } from "../card-drafts/autowrite.ts";
import type { DeliveriesStore } from "../dispatch/store.ts";
import type { FindingsStore } from "../findings/store.ts";
import type { FindingRow } from "../findings/types.ts";
import type { PeopleDirectory } from "../recipients/directory.ts";
import { isDeliverable, type NotifyFloors } from "../router/route.ts";
import type { BriefInput, CardDraftsLink, PendingDrafts } from "./compose.ts";

const BRIEF_SCAN_LIMIT = 300;
const DAY_MS = 86_400_000;

export type GatherDeps = {
  findings: Pick<FindingsStore, "listLive">;
  deliveries: Pick<DeliveriesStore, "activitySince">;
  directory: PeopleDirectory;
  /** `<APP_URL>/t/<slug>/card-drafts`, or null without APP_URL or a slug. */
  cardDraftsLink: CardDraftsLink;
};

/** What every recipient's brief is composed from. */
export type BriefContent = Omit<
  BriefInput,
  "recipientName" | "now" | "decisions"
> & {
  decisions: Array<FindingRow>;
};

export type GatherInput = {
  tenantId: string;
  settings: ManagerSettings;
  now: Date;
  floors: NotifyFloors;
};

/** The brief's content: decisions, pending drafts, team load and the last day's activity. */
export async function gatherBrief(
  deps: GatherDeps,
  run: GatherInput,
): Promise<BriefContent> {
  const live = (
    await deps.findings.listLive(run.tenantId, BRIEF_SCAN_LIMIT)
  ).filter((f) => f.status !== "acknowledged");
  const due = live.filter((finding) => needsDecision(finding, run));
  // With card_write on Carmen writes the drafts herself, so none waits for the reader.
  const written = new Set<string>(writingKinds(run.settings));
  const draftCount = due.filter(
    (finding) => isCardDraft(finding) && !written.has(finding.kind),
  ).length;
  const decisions = due
    .filter((finding) => !isCardDraft(finding))
    .sort(
      (a, b) =>
        Number(b.severity === "critical") - Number(a.severity === "critical") ||
        b.short_code - a.short_code,
    );
  const activity = await deps.deliveries.activitySince(
    run.tenantId,
    new Date(run.now.getTime() - DAY_MS),
  );
  return {
    decisions,
    pendingDrafts: {
      count: draftCount,
      link: draftCount ? await draftsLink(deps, run.tenantId) : null,
    },
    team: await teamLoad(deps.directory, live, run.settings),
    activity,
  };
}

/**
 * A drafted client-card entry: approved on the card-drafts page, so the brief
 * counts it instead of listing it as a decision.
 */
function isCardDraft(finding: FindingRow): boolean {
  return finding.kind === "card_stale_group";
}

/**
 * The card-drafts page link; null when it cannot be built. A failed read
 * only drops the link (logged): the brief still says drafts are waiting.
 */
async function draftsLink(
  deps: GatherDeps,
  tenantId: string,
): Promise<PendingDrafts["link"]> {
  try {
    return await deps.cardDraftsLink(tenantId);
  } catch (error) {
    console.error(
      `[carmen-manager-round] card-drafts link for ${tenantId} failed`,
      error,
    );
    return null;
  }
}

/** Owner-level or critical findings the tenant may already be told about. */
function needsDecision(finding: FindingRow, run: GatherInput): boolean {
  if (
    !isFindingKind(finding.kind) ||
    !isSendingMode(kindMode(run.settings, finding.kind))
  ) {
    return false;
  }
  const ownerLevel =
    finding.escalation_level === 2 || finding.severity === "critical";
  return (
    ownerLevel && isDeliverable(finding, finding.kind, run.settings, run.floors)
  );
}

/** Open items per responsible person, for kinds that run in team mode. */
async function teamLoad(
  directory: PeopleDirectory,
  live: Array<FindingRow>,
  settings: ManagerSettings,
): Promise<BriefInput["team"]> {
  const counts = new Map<string, number>();
  for (const finding of live) {
    if (
      finding.owner_user_id &&
      isFindingKind(finding.kind) &&
      kindMode(settings, finding.kind) === "team"
    ) {
      counts.set(
        finding.owner_user_id,
        (counts.get(finding.owner_user_id) ?? 0) + 1,
      );
    }
  }
  if (!counts.size) {
    return [];
  }
  const names = await directory.names([...counts.keys()]);
  return [...counts].map(([userId, open]) => ({
    name: names.get(userId) || "ללא שם",
    open,
  }));
}
