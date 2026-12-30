/** The one WhatsApp that carries every incident of a run. */
import { zonedClock } from "../_shared/time/zoned-clock.ts";
import type { WaitingIncident } from "./check-scope.ts";
import { isStopped, problemAction, problemLabel } from "./problem.ts";

/** Newly stopped accounts first, then reminders, then those that run again. */
const ORDER = ["opened", "worse", "reminder", "recovered"];

/** The message text, one block per account, also when two orgs watch the same one. */
export function watchMessage(incidents: Array<WaitingIncident>): string {
  const byAccount = new Map(
    incidents.map((incident) => [
      `${incident.ad_account_id}:${incident.pending}`,
      incident,
    ]),
  );
  return [...byAccount.values()]
    .sort(
      (a, b) => ORDER.indexOf(a.pending ?? "") - ORDER.indexOf(b.pending ?? ""),
    )
    .map(incidentBlock)
    .join("\n\n");
}

function incidentBlock(incident: WaitingIncident): string {
  const { problem, clientName } = incident;
  if (!problem) {
    return [
      `🟢 *חזר לעבוד: ${clientName}*`,
      `היה תקוע מ-${clock(incident.opened_at)} עד ${clock(incident.closed_at)}.`,
    ].join("\n");
  }
  return [
    `${title(incident.pending, problem)}: ${clientName}*`,
    `הבעיה: ${problemLabel(problem)}`,
    `זוהה: ${clock(incident.opened_at)}`,
    `מה לעשות: ${problemAction(problem)}`,
    `קישור לחיוב: ${billingLink(incident.ad_account_id)}`,
  ].join("\n");
}

function title(pending: string | null, problem: string): string {
  if (!isStopped(problem)) {
    return "🟡 *תשלום נכשל בחשבון המודעות";
  }
  return pending === "reminder"
    ? "🔴 *עדיין תקוע, חשבון המודעות"
    : "🔴 *חשבון המודעות נתקע";
}

/** The account's page in Meta's billing hub. */
function billingLink(adAccountId: string): string {
  return `https://business.facebook.com/billing_hub/accounts/details?asset_id=${adAccountId.replace(/^act_/, "")}`;
}

/** `27.12 בשעה 12:54`, Israel time. */
function clock(at: string | null): string {
  if (!at) {
    return "זמן לא ידוע";
  }
  const { day, month, hour, minute } = zonedClock(new Date(at));
  return `${day}.${month} בשעה ${two(hour)}:${two(minute)}`;
}

function two(value: number): string {
  return String(value).padStart(2, "0");
}
