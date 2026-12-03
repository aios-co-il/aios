import type {
  CampaignGoalMode,
  PulseCampaignBreakdownRow,
  PulseStatus,
} from "../_shared/campaign-pulse.ts";
import type { AgentRow } from "./database-contracts.ts";
import { z } from "npm:zod@3.25.76";

type PulseSnapshotColumns = AgentRow<"campaign_pulse_snapshots">;

/**
 * Snapshot row as written by the campaign-pulse job. The generated types expose
 * the enum-like text and jsonb columns loosely; the pulse helpers rely on these.
 */
export type PulseSnapshotRow = Pick<
  PulseSnapshotColumns,
  | "tenant_id"
  | "calculated_at"
  | "data_fresh_through"
  | "is_ecommerce"
  | "spend_7d"
  | "lead_spend_7d"
  | "ecommerce_spend_7d"
  | "leads_7d"
  | "cpl_7d"
  | "cpl_change_pct"
  | "purchases_7d"
  | "revenue_7d"
  | "roas_7d"
  | "roas_change_pct"
  | "source"
  | "last_meta_change_at"
  | "last_meta_change_type"
  | "last_meta_change_actor"
  | "last_meta_change_object"
  | "meta_change_availability"
  | "client_id"
  | "agency_id"
> & {
  status: PulseStatus;
  campaign_goal_mode: CampaignGoalMode;
  lead_goal_status: PulseStatus | null;
  ecommerce_goal_status: PulseStatus | null;
  flags: Array<string> | null;
  last_client_call_at?: string | null;
  last_client_call_by?: string | null;
  campaign_breakdown?: Array<PulseCampaignBreakdownRow> | null;
  clients: { name: string } | null;
  agencies: { name: string } | null;
};

export type RetentionPulseRow = Pick<
  PulseSnapshotColumns,
  "client_id" | "status" | "calculated_at"
> & {
  flags: Array<string> | null;
  last_client_call_at?: string | null;
};

const crmRecordDaySchema = z.object({ date: z.string().min(1) });

/** Day string of a synced insight row; non-string dates never match a day window. */
export function crmRecordDay(data: unknown): string | null {
  const parsed = crmRecordDaySchema.safeParse(data);
  return parsed.success ? parsed.data.date : null;
}

/** `name` of an embedded relation (`clients(name)`) whose select type is unresolved. */
const relationNameSchema = z.object({ name: z.unknown() }).catch({});

/** Reads a joined client name without exposing scalar values. */
export function relationName(value: unknown): unknown {
  return relationNameSchema.parse(value).name;
}

/** Legacy finance row; the embedded client name is read from `clients`. */
const financeEntrySchema = z.object({ clients: z.unknown() }).passthrough();

/** Projects valid finance rows while preserving their original fields. */
export function financeEntries(rows: Array<unknown>) {
  return rows.flatMap((row) => {
    const entry = financeEntrySchema.safeParse(row);
    return entry.success
      ? [{ ...entry.data, client_name: relationName(entry.data.clients) }]
      : [];
  });
}
