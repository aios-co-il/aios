// The tenant slug every unsubscribe link of a broadcast names
// (/unsubscribe/:tenantSlug); looked up once per broadcast.
import type { DbClient } from "../_shared/supabase-clients.ts";

/** The broadcast tenant's slug, for the unsubscribe page link. */
export async function tenantSlugOf(
  db: DbClient,
  tenantId: string,
): Promise<string> {
  const { data, error } = await db
    .from("tenants")
    .select("slug")
    .eq("id", tenantId)
    .maybeSingle();
  if (error) {
    throw error;
  }
  const slug: unknown = data?.slug;
  if (typeof slug !== "string" || !slug) {
    throw new Error(`tenant ${tenantId} has no slug`);
  }
  return slug;
}
