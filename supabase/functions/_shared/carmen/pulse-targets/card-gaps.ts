import { summarizePulseTargets } from "../../pulse/targets/summary.ts";
import type { PulseTargetDb, PulseTargetToolContext } from "./context.ts";
import { adTables, requestedClientIds } from "./get-pulse-targets.ts";

/** The client card fields the agency pilot needs, with their Hebrew names. */
export const CARD_FIELD_LABELS = {
  monthly_budget: "תקציב חודשי",
  pulse_target: "יעד עלות לליד או ROAS",
  responsible_campaigner: "קמפיינר אחראי",
  whatsapp_group: "קבוצת וואטסאפ",
  meeting_day: "יום פגישה",
} as const;

export type CardField = keyof typeof CARD_FIELD_LABELS;

/** The card columns the check reads. */
export type CardRow = {
  id: string;
  name: string;
  monthly_budget: number | null;
  responsible_campaigner_id: string | null;
  whatsapp_group_id: string | null;
  meeting_weekday: number | null;
};

/** The fields one client's card is missing; `hasTarget` comes from its report tables. */
export function cardGaps(row: CardRow, hasTarget: boolean): Array<CardField> {
  const missing: Array<CardField> = [];
  if (!row.monthly_budget || row.monthly_budget <= 0) {
    missing.push("monthly_budget");
  }
  if (!hasTarget) {
    missing.push("pulse_target");
  }
  if (!row.responsible_campaigner_id) {
    missing.push("responsible_campaigner");
  }
  if (!row.whatsapp_group_id) {
    missing.push("whatsapp_group");
  }
  if (row.meeting_weekday === null) {
    missing.push("meeting_day");
  }
  return missing;
}

const MAX_CLIENTS = 500;
const MAX_CLIENTS_RETURNED = 60;

/**
 * get_client_card_gaps: which active and onboarding clients in the caller's scope
 * miss a card field the agency pilot needs, most gaps first.
 */
export async function getClientCardGaps(
  db: PulseTargetDb,
  ctx: PulseTargetToolContext,
  args: Record<string, unknown>,
) {
  const scope = await requestedClientIds(db, ctx, args);
  if (scope && !Array.isArray(scope)) {
    return scope;
  }
  if (scope && !scope.length) {
    return { clients: [], clients_checked: 0, note: "אין לקוחות בהרשאה שלך" };
  }
  const rows = await cardRows(db, ctx, scope);
  const read = await adTables(
    db,
    ctx,
    rows.map((row) => row.id),
  );
  const targeted = new Set(
    summarizePulseTargets({ tables: read.tables })
      .clients.filter(
        (c) => c.platform_targets.length > 0 || c.campaign_targets.length > 0,
      )
      .map((c) => c.client_id),
  );
  const gaps = rows
    .map((row) => ({
      client_id: row.id,
      client_name: row.name,
      missing: cardGaps(row, targeted.has(row.id)),
    }))
    .filter((client) => client.missing.length > 0)
    .sort((a, b) => b.missing.length - a.missing.length);
  return {
    clients: gaps.slice(0, MAX_CLIENTS_RETURNED).map((client) => ({
      ...client,
      missing_labels: client.missing.map((field) => CARD_FIELD_LABELS[field]),
    })),
    clients_checked: rows.length,
    complete_count: rows.length - gaps.length,
    truncated:
      read.partial ||
      rows.length >= MAX_CLIENTS ||
      gaps.length > MAX_CLIENTS_RETURNED,
  };
}

/** The card columns of the clients in scope (every client in the caller's tenants when null). */
async function cardRows(
  db: PulseTargetDb,
  ctx: PulseTargetToolContext,
  scope: Array<string> | null,
): Promise<Array<CardRow>> {
  // tenant-scope: the caller's accessible tenants, the scope get_pulse_targets reads too.
  let query = db
    .from("clients")
    .select(
      "id, name, monthly_budget, responsible_campaigner_id, whatsapp_group_id, meeting_weekday",
    )
    .in("tenant_id", ctx.accessibleTenantIds)
    .in("status", ["active", "onboarding"])
    .limit(MAX_CLIENTS);
  if (scope) {
    query = query.in("id", scope.slice(0, MAX_CLIENTS));
  }
  const { data, error } = await query;
  if (error) {
    throw error;
  }
  return data || [];
}
