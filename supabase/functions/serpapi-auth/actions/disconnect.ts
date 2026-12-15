import type { Db } from "../db.ts";
import { json } from "../responses.ts";

/** action=disconnect: turns off the tenant's DataForSEO and old SerpApi rows. */
export async function disconnectAction(
  db: Db,
  tenantId: string,
): Promise<Response> {
  for (const type of ["dataforseo", "serpapi"]) {
    await db
      .from("tenant_integrations")
      .update({ is_active: false })
      .eq("tenant_id", tenantId)
      .eq("integration_type", type);
  }
  return json({ success: true });
}
