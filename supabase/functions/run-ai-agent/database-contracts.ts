import type { Database } from "../_shared/database.types.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";

export type AgentRow<Name extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][Name]["Row"];

/** Update tables inherit tenant scope from their parent record. */
export async function requireUpdateEntityScope(
  db: DbClient,
  table: "leads" | "tasks",
  id: string,
  tenantIds: Array<string>,
): Promise<void> {
  const { data, error } = await db
    .from(table)
    .select("id")
    .eq("id", id)
    .in("tenant_id", tenantIds)
    .maybeSingle();
  if (error) {
    throw error;
  }
  if (!data) {
    throw new Error("Update entity is outside the accessible tenants");
  }
}
