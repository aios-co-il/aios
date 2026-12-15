/* eslint-disable @typescript-eslint/no-explicit-any -- lead rows are untyped */
import { supabase } from "@/integrations/supabase/client";
import type { TablesUpdate } from "@/integrations/supabase/types";
import type { LeadUpdate } from "./planLeadWrites";

/** The lead's set values, without tenant_id. */
export function fieldsFromFile(lead: any): Record<string, any> {
  const out: Record<string, any> = {};
  for (const [key, value] of Object.entries(lead)) {
    if (key !== "tenant_id" && value !== null && value !== undefined) {
      out[key] = value;
    }
  }
  return out;
}

/** Whether a stored value counts as empty. */
function isEmpty(value: unknown) {
  return value === null || value === undefined || value === "";
}

/**
 * Fills in, on each matched existing lead, only the fields that are empty
 * there and that the file sets; nothing else changes (status, source and
 * created_at included). Leads are read and written in the tenant only.
 */
export async function fillExistingLeads(
  updates: Array<LeadUpdate>,
  tenantId: string,
) {
  const columns = [
    ...new Set(updates.flatMap((u) => Object.keys(u.fromFile ?? {}))),
  ];
  if (updates.length === 0 || columns.length === 0) {
    return;
  }
  const { data: current, error } = await supabase
    .from("leads")
    .select(["id", ...columns].join(", "))
    .in(
      "id",
      updates.map((u) => u.existingId),
    )
    .eq("tenant_id", tenantId);
  if (error) {
    throw error;
  }
  const byId = new Map<string, any>(
    ((current ?? []) as Array<any>).map((row) => [row.id, row]),
  );
  for (const u of updates) {
    const existing = byId.get(u.existingId);
    if (!existing) {
      continue;
    }
    const patch: TablesUpdate<"leads"> = Object.fromEntries(
      Object.entries(u.fromFile ?? {}).filter(([key]) =>
        isEmpty(existing[key]),
      ),
    );
    if (Object.keys(patch).length === 0) {
      continue;
    }
    const { error: updateError } = await supabase
      .from("leads")
      .update(patch)
      .eq("id", u.existingId)
      .eq("tenant_id", tenantId);
    if (updateError) {
      throw updateError;
    }
  }
}
