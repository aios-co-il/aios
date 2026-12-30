/** The agencies whose clients are watched, and whom each one reports to. */
import type { DbClient } from "../_shared/supabase-clients.ts";

export type WatchScope = {
  id: string;
  /** The org that owns the clients. */
  tenant_id: string;
  agency_id: string;
  recipient_user_id: string;
  /** The org whose Carmen line sends. */
  send_tenant_id: string;
  /** Hold messages between 21:00 and 07:00 Israel time. */
  daytime_only: boolean;
};

/** Every enabled scope. */
export async function loadScopes(
  db: Pick<DbClient, "from">,
): Promise<Array<WatchScope>> {
  const { data, error } = await db
    .from("ad_account_watch_scopes")
    // tenant-scope: the cron serves every org; each scope is then read by its own tenant_id
    .select(
      "id, tenant_id, agency_id, recipient_user_id, send_tenant_id, daytime_only",
    )
    .eq("enabled", true)
    .order("created_at");
  if (error) {
    throw new Error(`watch scopes read failed: ${error.message}`);
  }
  return data ?? [];
}
