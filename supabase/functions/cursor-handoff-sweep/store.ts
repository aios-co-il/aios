import type { DbClient } from "../_shared/supabase-clients.ts";

/** Overdue `sent` handoff row scanned by the 5-minute safety sweep. */
export type OverdueCursorHandoff = {
  id: string;
  tenant_id: string;
  cursor_agent_id: string;
  reply_session: string;
  pr_url: string | null;
};

/** Lists overdue unanswered handoffs across tenants for the cron sweep. */
export async function listOverdueHandoffs(
  sb: DbClient,
  cutoffIso: string,
  limit: number,
): Promise<Array<OverdueCursorHandoff>> {
  // tenant-scope: cron safety sweep scans overdue sent handoffs across tenants; every update and reply scopes by row.tenant_id
  const { data, error } = await sb
    .from("cursor_handoffs")
    .select("id, tenant_id, cursor_agent_id, reply_session, pr_url")
    .eq("status", "sent")
    .lt("created_at", cutoffIso)
    .order("created_at", { ascending: true })
    .limit(limit);

  if (error) {
    throw new Error(`overdue cursor handoffs lookup failed: ${error.message}`);
  }
  return data ?? [];
}

/** Records last_checked_at (and discovered run_id/pr_url) scoped to the row's tenant. */
export async function touchCheckedHandoff(
  sb: DbClient,
  handoff: OverdueCursorHandoff,
  patch: { lastCheckedAt: string; runId: string | null; prUrl: string | null },
): Promise<void> {
  const update: { last_checked_at: string; run_id?: string; pr_url?: string } =
    { last_checked_at: patch.lastCheckedAt };

  if (patch.runId) {
    update.run_id = patch.runId;
  }
  if (patch.prUrl) {
    update.pr_url = patch.prUrl;
  }

  const { error } = await sb
    .from("cursor_handoffs")
    .update(update)
    .eq("id", handoff.id)
    .eq("tenant_id", handoff.tenant_id);

  if (error) {
    throw new Error(`handoff check update failed: ${error.message}`);
  }
}
