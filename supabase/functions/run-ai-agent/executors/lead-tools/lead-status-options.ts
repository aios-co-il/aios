import type { DbClient } from "../../../_shared/supabase-clients.ts";
import { fetchActiveLeadPipelineStages } from "../../../_shared/lead-pipeline-stage.ts";

type StatusOption = { key: string; label: string };

/** What a lead of this org can be set to, as the leads screen offers it. */
export type LeadStatusOptions = {
  stages: Array<StatusOption>;
  response_statuses: Array<StatusOption>;
};

/** What update_lead_status was asked to set: a key or a label for each field. */
export type LeadStatusRequest = { status?: string; response_status?: string };

export type LeadStatusChange =
  | {
      ok: true;
      /** The columns to write, as keys. */
      values: LeadStatusRequest;
      /** The labels the leads screen shows for them. */
      labels: Array<string>;
    }
  | {
      ok: false;
      answer: { success: false; error: string } & LeadStatusOptions;
    };

/** The org's active pipeline stages and response statuses. */
export async function loadLeadStatusOptions(
  supabase: DbClient,
  tenantId: string,
): Promise<LeadStatusOptions> {
  const [stages, statuses] = await Promise.all([
    fetchActiveLeadPipelineStages(supabase, tenantId),
    supabase
      .from("lead_statuses")
      .select("status_key, label")
      .eq("tenant_id", tenantId)
      .eq("is_active", true)
      .order("sort_order", { ascending: true }),
  ]);
  if (!stages.ok) {
    throw new Error("Failed to load lead pipeline stages");
  }
  if (statuses.error) {
    throw statuses.error;
  }

  return {
    stages: stages.stages.map((stage) => ({
      key: stage.stage_key,
      label: stage.label,
    })),
    response_statuses: statuses.data.map((status) => ({
      key: status.status_key,
      label: status.label,
    })),
  };
}

/**
 * Turns the asked names into keys. A name the org does not have changes nothing and
 * answers with the names it has: unlike lead intake, which must never lose a lead,
 * an agent can ask again, and a fallback would move the lead to the first stage.
 */
export async function resolveLeadStatusChange(
  supabase: DbClient,
  tenantId: string,
  request: LeadStatusRequest,
): Promise<LeadStatusChange> {
  const options = await loadLeadStatusOptions(supabase, tenantId);
  const values: LeadStatusRequest = {};
  const labels: Array<string> = [];

  for (const field of ["status", "response_status"] as const) {
    const asked = request[field];
    if (asked === undefined) {
      continue;
    }
    const own = field === "status" ? "stages" : "response_statuses";
    const match = findOption(options[own], asked);
    if (!match) {
      return {
        ok: false,
        answer: {
          success: false,
          error: unknownNameError(field, asked, options),
          ...options,
        },
      };
    }
    values[field] = match.key;
    labels.push(match.label);
  }

  return { ok: true, values, labels };
}

/** The option with this key or label, ignoring case and outer spaces. */
function findOption(
  options: Array<StatusOption>,
  asked: string,
): StatusOption | undefined {
  const wanted = asked.trim().toLowerCase();
  return (
    options.find((option) => option.key.toLowerCase() === wanted) ??
    options.find((option) => option.label.trim().toLowerCase() === wanted)
  );
}

/** Says that nothing changed, and which argument takes the name if the other one does. */
function unknownNameError(
  field: keyof LeadStatusRequest,
  asked: string,
  options: LeadStatusOptions,
): string {
  if (field === "status" && findOption(options.response_statuses, asked)) {
    return `הליד לא עודכן: "${asked}" הוא סטטוס תגובה ולא שלב. קראי שוב עם response_status.`;
  }
  if (field === "response_status" && findOption(options.stages, asked)) {
    return `הליד לא עודכן: "${asked}" הוא שלב ולא סטטוס תגובה. קראי שוב עם status.`;
  }
  const kind = field === "status" ? "שלב" : "סטטוס תגובה";
  return `הליד לא עודכן: אין בארגון ${kind} בשם "${asked}". האפשרויות מצורפות.`;
}
