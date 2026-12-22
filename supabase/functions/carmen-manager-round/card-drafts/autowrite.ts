/**
 * Carmen's own card writes: for each kind with manager.kinds.<kind>.card_write
 * on, in every mode but off, the drafted entry of every live finding is
 * written to the client card and the finding is closed, before routing, so
 * nobody is asked to approve what is already on the card. The switch is
 * separate from sending: observe and david_only write too, and still send
 * only what they sent. Only drafts of the current rules (rules_version) about
 * events since the collector's first run qualify. A reported call or meeting
 * is written as part of the summary and never as client contact, since only a
 * person may vouch for contact (card-draft-write.ts). A settings change
 * during the writes stops the rest, as it stops sends. A dry run only counts.
 */
import { cardDraftOf } from "../../_shared/manager-round/card-draft.ts";
import {
  writeCardDraft,
  type CardDraftWritePorts,
} from "../../_shared/manager-round/card-draft-write.ts";
import {
  FINDING_KINDS,
  type FindingKind,
  isFindingKind,
} from "../../_shared/manager-round/kinds.ts";
import { kindMode } from "../../_shared/manager-round/modes.ts";
import type { ManagerSettings } from "../../_shared/manager-round/settings.ts";
import { jsonObject } from "../../_shared/pulse/json.ts";
import { GROUP_UPDATES_VERSION } from "../collectors/group-updates/id.ts";
import type { FindingsStore } from "../findings/store.ts";
import type { FindingRow } from "../findings/types.ts";
import type { NotifyFloors } from "../router/route.ts";

export type CardWriteReport = {
  written: number;
  /** Would be written (dry run). */
  planned: number;
  failed: number;
  /**
   * Written, but someone closed the finding meanwhile (a person approved it),
   * so the closing function answered false.
   */
  already_closed: number;
  /** Findings written (or, in a dry run, to be written); never routed. */
  finding_ids: Array<string>;
  /** A settings change stopped the writes; the rest wait for the next round. */
  stopped: boolean;
  /** The first failed write's error, kept in the heartbeat row. */
  error: string | null;
};

export type AutowriteRun = {
  tenantId: string;
  settings: ManagerSettings;
  floors: NotifyFloors;
  dryRun: boolean;
  /** True once the stored settings differ from `settings`; checked before each write. */
  settingsChanged: () => Promise<boolean>;
  /** A dry run's candidates as unstored findings (dry-run.ts). */
  virtual?: Array<FindingRow>;
};

/** At most this many drafts are written per tenant run; the rest wait a round. */
const SCAN_LIMIT = 50;

/** Writes the due drafts; null when no kind writes the card. */
export async function writeOwnDrafts(
  deps: { findings: FindingsStore; cardDrafts: CardDraftWritePorts },
  run: AutowriteRun,
): Promise<CardWriteReport | null> {
  const kinds = writingKinds(run.settings);
  if (!kinds.length) {
    return null;
  }
  const stored = await deps.findings.listLive(
    run.tenantId,
    SCAN_LIMIT,
    kinds,
    undefined,
    GROUP_UPDATES_VERSION,
  );
  const due = [...stored, ...(run.virtual ?? [])].filter((finding) =>
    isDue(finding, kinds, run),
  );
  if (run.dryRun) {
    return report({ planned: due.length, finding_ids: due.map((f) => f.id) });
  }
  return writeAll(deps.cardDrafts, run, due);
}

/** Kinds that run with card_write on. */
export function writingKinds(settings: ManagerSettings): Array<FindingKind> {
  return FINDING_KINDS.filter(
    (kind) =>
      kindMode(settings, kind) !== "off" &&
      settings.kinds[kind]?.card_write === true,
  );
}

/**
 * A finding of a writing kind with a client, a draft of the current rules and
 * an event since the collector's first run.
 */
function isDue(
  finding: FindingRow,
  kinds: Array<FindingKind>,
  run: AutowriteRun,
): boolean {
  const kind = finding.kind;
  if (!isFindingKind(kind) || !kinds.includes(kind) || !finding.client_id) {
    return false;
  }
  const floor = run.floors[kind];
  return (
    !!cardDraftOf(finding.evidence) &&
    jsonObject(finding.evidence)?.rules_version === GROUP_UPDATES_VERSION &&
    (!floor || Date.parse(finding.source_event_at) >= Date.parse(floor))
  );
}

/**
 * Writes each draft while the settings stand; a failure is counted and
 * logged, and the rest go on. After a settings change the rest wait for the
 * next round, which reads the new settings.
 */
async function writeAll(
  ports: CardDraftWritePorts,
  run: AutowriteRun,
  due: Array<FindingRow>,
): Promise<CardWriteReport> {
  const done = report({});
  for (const finding of due) {
    const draft = cardDraftOf(finding.evidence);
    if (!draft || !finding.client_id) {
      continue;
    }
    if (await run.settingsChanged()) {
      done.stopped = true;
      break;
    }
    try {
      const written = await writeCardDraft(ports, {
        tenantId: run.tenantId,
        finding: { ...finding, client_id: finding.client_id },
        draft,
        approvedBy: null,
      });
      done.written += 1;
      done.finding_ids.push(finding.id);
      if (!written.resolved) {
        done.already_closed += 1;
      }
    } catch (error) {
      done.failed += 1;
      done.error ??= error instanceof Error ? error.message : String(error);
      console.error("[carmen-manager-round] card write", finding.id, error);
    }
  }
  return done;
}

/** A report with zero counts by default. */
function report(fields: Partial<CardWriteReport>): CardWriteReport {
  return {
    written: 0,
    planned: 0,
    failed: 0,
    already_closed: 0,
    finding_ids: [],
    stopped: false,
    error: null,
    ...fields,
  };
}
