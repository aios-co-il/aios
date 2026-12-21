/** The per-org daily cap on character pictures (claim_carmen_persona_image_run). */

import type { DbClient } from "../_shared/supabase-clients.ts";

/** Picture requests per org per day: tries while making characters, and characters given skins. */
export const DAILY_CAPS = { draft: 10, skins: 3 } as const;

/** Records one generation for the org; false once the day's cap is used. */
export async function claim(
  db: DbClient,
  userId: string,
  tenantId: string,
  kind: keyof typeof DAILY_CAPS,
): Promise<boolean> {
  const { data, error } = await db.rpc("claim_carmen_persona_image_run", {
    p_tenant_id: tenantId,
    p_user_id: userId,
    p_kind: kind,
    p_cap: DAILY_CAPS[kind],
  });
  if (error) {
    throw new Error(`claim_carmen_persona_image_run failed: ${error.message}`);
  }
  return data === true;
}
