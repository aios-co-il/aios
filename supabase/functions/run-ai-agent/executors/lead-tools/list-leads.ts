import { z } from "npm:zod@3.25.76";
import {
  toolInputObjectSchema,
  optionalToolTextSchema,
  optionalToolNumberSchema,
} from "../../tool-input-schemas.ts";
import type { ToolExecutionContext } from "../../tool-context.ts";

import type { DbClient } from "../../../_shared/supabase-clients.ts";
import { jerusalemYmd } from "../../../_shared/calendarTimeZone.ts";
import { notRelevantStatusKeys } from "../../../_shared/leads/not-relevant.ts";

/** Lists leads within the resolved tenant scope. */
export async function executeListLeads(
  args: ListLeadsArgs,
  context: Pick<
    ToolExecutionContext,
    "supabase" | "tenantId" | "accessibleTenantIds"
  >,
) {
  const { supabase, tenantId, accessibleTenantIds } = context;
  const input = listLeadsInputSchema.parse(args);

  return listLeads(
    supabase,
    { tenantId, tenantIds: accessibleTenantIds },
    { ...args, ...input },
  );
}

const listLeadsInputSchema = toolInputObjectSchema.pipe(
  z.object({
    limit: optionalToolNumberSchema,
    status: optionalToolTextSchema,
  }),
);

export type ListLeadsArgs = {
  status?: string;
  response_status?: string;
  include_not_relevant?: boolean;
  follow_up?: "today" | "overdue";
  with_recording?: boolean;
  limit?: number;
};

const LEAD_COLUMNS =
  "id, company_name, contact_name, phone, status, response_status, follow_up_date, source, created_at";

const LEAD_WITH_RECORDINGS_COLUMNS = `${LEAD_COLUMNS}, recordings:zoom_recordings!inner(id, meeting_topic, start_time, summary_short)`;

/**
 * list_leads: the newest leads of the caller's tenants. Like the leads screen,
 * it hides "not relevant" leads unless asked for them (include_not_relevant)
 * or for one response status by name. with_recording keeps only leads that have a meeting
 * recording in the caller's own org, each with its recordings.
 */
export async function listLeads(
  supabase: Pick<DbClient, "from">,
  { tenantId, tenantIds }: { tenantId: string; tenantIds: Array<string> },
  args: ListLeadsArgs,
) {
  const hidden =
    args.include_not_relevant || args.response_status
      ? []
      : await notRelevantKeysFor(supabase, tenantIds);

  // tenant-scope: accessibleTenantIds, the caller's tenant plus agencies shared with it (as before).
  let query = supabase
    .from("leads")
    .select(args.with_recording ? LEAD_WITH_RECORDINGS_COLUMNS : LEAD_COLUMNS)
    .in("tenant_id", tenantIds)
    .order("created_at", { ascending: false })
    .limit(Math.min(args.limit ?? 20, 100));
  if (args.with_recording) {
    // Members see only their own org's recordings, also when an agency's leads are shared.
    query = query.eq("recordings.tenant_id", tenantId);
  }
  if (args.status) {
    query = query.eq("status", args.status);
  }
  if (args.response_status) {
    query = query.eq("response_status", args.response_status);
  }
  if (hidden.length > 0) {
    query = query.or(
      `response_status.is.null,response_status.not.in.(${hidden.map(quoted).join(",")})`,
    );
  }
  if (args.follow_up === "today") {
    query = query.eq("follow_up_date", jerusalemYmd(new Date()));
  } else if (args.follow_up === "overdue") {
    query = query.lt("follow_up_date", jerusalemYmd(new Date()));
  }

  const { data, error } = await query;
  if (error) {
    throw error;
  }
  return {
    count: data.length,
    leads: data,
    ...(hidden.length > 0 ? { hidden_response_statuses: hidden } : {}),
  };
}

/** The not-relevant response-status keys of these tenants (built-in plus custom labels). */
async function notRelevantKeysFor(
  supabase: Pick<DbClient, "from">,
  tenantIds: Array<string>,
): Promise<Array<string>> {
  // tenant-scope: the same accessibleTenantIds as the leads read.
  const { data, error } = await supabase
    .from("lead_statuses")
    .select("status_key, label")
    .in("tenant_id", tenantIds);
  if (error) {
    throw error;
  }
  return notRelevantStatusKeys(data ?? []);
}

/** A PostgREST list value: custom status keys can hold commas or quotes. */
function quoted(key: string): string {
  return `"${key.replace(/["\\]/g, "\\$&")}"`;
}
