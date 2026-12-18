import { z } from "npm:zod@3.25.76";
import type {
  CampaignGoalMode,
  PulseCampaignBreakdownRow,
  PulseStatus,
} from "../_shared/campaign-pulse.ts";
import type { AgentRow } from "./database-contracts.ts";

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

const pulseStatus = z.enum(["healthy", "warning", "critical", "no_data"]);
const flags = z.array(z.string()).nullable();
const optionalText = z.string().nullish();
const namedRelation = z.object({ name: z.string() }).passthrough().nullable();

const campaignBreakdownRow = z
  .object({
    goal: optionalText,
    status: optionalText,
    alert_eligible: z.boolean().nullish(),
    campaign_name: optionalText,
    client_name: optionalText,
    status_reason: optionalText,
  })
  .passthrough();

/** Row of the dynamic-column pulse select; the DB constraints guarantee these shapes. */
const pulseSnapshotRowSchema: z.ZodType<
  PulseSnapshotRow,
  z.ZodTypeDef,
  unknown
> = z
  .object({
    tenant_id: z.string(),
    calculated_at: z.string(),
    data_fresh_through: z.string().nullable(),
    is_ecommerce: z.boolean(),
    spend_7d: z.number(),
    lead_spend_7d: z.number(),
    ecommerce_spend_7d: z.number(),
    leads_7d: z.number(),
    cpl_7d: z.number().nullable(),
    cpl_change_pct: z.number().nullable(),
    purchases_7d: z.number(),
    revenue_7d: z.number(),
    roas_7d: z.number().nullable(),
    roas_change_pct: z.number().nullable(),
    source: z.string(),
    last_meta_change_at: z.string().nullable(),
    last_meta_change_type: z.string().nullable(),
    last_meta_change_actor: z.string().nullable(),
    last_meta_change_object: z.string().nullable(),
    meta_change_availability: z.string().nullable(),
    client_id: z.string(),
    agency_id: z.string().nullable(),
    status: pulseStatus,
    campaign_goal_mode: z.enum(["leads", "ecommerce", "hybrid"]),
    lead_goal_status: pulseStatus.nullable(),
    ecommerce_goal_status: pulseStatus.nullable(),
    flags,
    last_client_call_at: optionalText,
    last_client_call_by: optionalText,
    campaign_breakdown: z.array(campaignBreakdownRow).nullish(),
    clients: namedRelation,
    agencies: namedRelation,
  })
  .passthrough();

const retentionPulseRowSchema: z.ZodType<
  RetentionPulseRow,
  z.ZodTypeDef,
  unknown
> = z
  .object({
    client_id: z.string(),
    status: z.string(),
    calculated_at: z.string(),
    flags,
    last_client_call_at: optionalText,
  })
  .passthrough();

/** Keeps the rows accepted by their domain schema. */
function validRows<Row>(
  schema: z.ZodType<Row, z.ZodTypeDef, unknown>,
  rows: Array<unknown>,
): Array<Row> {
  return rows.flatMap((row) => {
    const parsed = schema.safeParse(row);
    if (parsed.success) {
      return [parsed.data];
    }
    console.warn("Skipping invalid pulse row", {
      fields: parsed.error.issues.map(({ path }) => path.join(".")),
    });
    return [];
  });
}

/** Pulse rows that match the snapshot shape; malformed rows are skipped. */
export function pulseSnapshotRows(
  rows: Array<unknown>,
): Array<PulseSnapshotRow> {
  return validRows(pulseSnapshotRowSchema, rows);
}

/** Validates the fields consumed by the retention scan. */
export function retentionPulseRows(
  rows: Array<unknown>,
): Array<RetentionPulseRow> {
  return validRows(retentionPulseRowSchema, rows);
}
