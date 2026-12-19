/**
 * The approval bundle (agency pilot item 4): at 09:00 and 16:00 Sunday–Friday
 * (Asia/Jerusalem), each brief recipient of a tenant that turned it on
 * (manager.approval_bundle: true) gets, from Carmen's line, the open requests
 * they may approve, with their codes. One send per recipient per slot (claimed
 * first, like the morning brief); nothing is sent when nothing waits.
 */
import { loadApproverScope } from "../../_shared/carmen/approvals/approver.ts";
import { canApproveRow } from "../../_shared/carmen/approvals/gate.ts";
import { loadPendingApprovals } from "../../_shared/carmen/approvals/pending.ts";
import { isJsonObject } from "../../_shared/pulse/json.ts";
import type { Json } from "../../_shared/database.types.ts";
import type { DbClient } from "../../_shared/supabase-clients.ts";
import { latestSlot } from "../calendar/slots.ts";
import {
  type SendStaffMessage,
  SEND_RESERVE_MS,
  sendText,
} from "../dispatch/send-text.ts";
import type { Recipient } from "../findings/types.ts";
import type { BriefRun } from "../brief/send.ts";
import type { RoundStateStore } from "../state/store.ts";
import { composeApprovalBundle } from "./compose.ts";

/** Bundle slots: 09:00 and 16:00 Sunday–Friday, Israel time. */
export const BUNDLE_CRON = "0 9,16 * * 0-5";

/** Prefix of the per-recipient bundle slot keys in carmen_round_state. */
export const BUNDLE_STATE_PREFIX = "bundle:";

export type BundleDeps = {
  db: Pick<DbClient, "from">;
  state: RoundStateStore;
  send: SendStaffMessage;
};

export type BundleReport = {
  slot: string;
  sent: Array<{ key: string; status: string; count: number; text?: string }>;
};

/** True when the tenant's pulse_alert_rules turn the bundle on. */
export function bundleEnabled(rules: Json | null): boolean {
  return (
    isJsonObject(rules) &&
    isJsonObject(rules.manager) &&
    rules.manager.approval_bundle === true
  );
}

/** Sends the due bundle; null when no slot is due, it is off, or nothing waits. */
export async function sendApprovalBundleIfDue(
  deps: BundleDeps,
  run: BriefRun,
): Promise<BundleReport | null> {
  const slot =
    latestSlot(BUNDLE_CRON, run.now) ?? (run.dryRun ? run.now : null);
  if (!slot || !bundleEnabled(await deps.state.loadRules(run.tenantId))) {
    return null;
  }
  const listed = await loadPendingApprovals(deps.db, run.tenantId, run.now);
  if (!listed.length) {
    return null;
  }
  const report: BundleReport = { slot: slot.toISOString(), sent: [] };
  for (const recipient of await run.recipients()) {
    const rows = await approvableBy(deps, run.tenantId, recipient, listed);
    if (!rows.length || (!run.dryRun && !run.budget.hasTime(SEND_RESERVE_MS))) {
      continue;
    }
    const text = composeApprovalBundle(rows, listed);
    if (run.dryRun) {
      report.sent.push({
        key: recipient.key,
        status: "preview",
        count: rows.length,
        text,
      });
      continue;
    }
    if (await run.settingsChanged()) {
      break;
    }
    const key = `${BUNDLE_STATE_PREFIX}${recipient.key}`;
    if (!(await deps.state.claimSlot(run.tenantId, key, slot))) {
      continue;
    }
    const outcome = await sendText(
      deps.send,
      run.tenantId,
      recipient.phone,
      text,
    );
    report.sent.push({
      key: recipient.key,
      status: outcome.status,
      count: rows.length,
    });
  }
  return report.sent.length ? report : null;
}

/** The listed rows this recipient may approve (gate.ts, roles in this tenant). */
async function approvableBy<
  T extends { tool_name: string | null; requested_by: string | null },
>(
  deps: BundleDeps,
  tenantId: string,
  recipient: Recipient,
  listed: ReadonlyArray<T>,
): Promise<Array<T>> {
  if (!recipient.user_id || !recipient.phone) {
    return [];
  }
  const scope = await loadApproverScope(deps.db, tenantId, recipient.user_id);
  if (!scope.member && !scope.roles.includes("super_admin")) {
    return [];
  }
  return listed.filter(
    (row) =>
      canApproveRow(row, { userId: recipient.user_id, roles: scope.roles }).ok,
  );
}
