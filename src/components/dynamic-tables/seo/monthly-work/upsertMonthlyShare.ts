import { buildDefaultShareToken } from "@/lib/share-slug";
import type { SeoMonthlyShareSnapshot } from "@/lib/seoMonthlyShareSnapshot";
import { seoMonthlyDb } from "./seoMonthlyDb";
import type { MonthlyClientRow, MonthlyShareRow } from "./monthlyWorkTypes";

/** Inputs for publishing the month's frozen snapshot. */
export interface UpsertMonthlyShareInput {
  tenantId: string;
  userId: string;
  clientId: string;
  month: string;
  client?: MonthlyClientRow | null;
  existingShare?: MonthlyShareRow | null;
  snapshot: SeoMonthlyShareSnapshot;
}

/**
 * Updates the month's existing share with the snapshot (re-activating it),
 * or creates one with a token from the client's site. Returns the token.
 */
export async function upsertMonthlyShare({
  tenantId,
  userId,
  clientId,
  month,
  client,
  existingShare,
  snapshot,
}: UpsertMonthlyShareInput): Promise<string> {
  if (existingShare?.share_token) {
    const { error } = await seoMonthlyDb
      .from("seo_monthly_shares")
      .update({
        snapshot,
        is_active: true,
        tenant_id: tenantId,
        updated_at: new Date().toISOString(),
      })
      .eq("client_id", clientId)
      .eq("month", month);
    if (error) {
      throw error;
    }
    return existingShare.share_token;
  }
  const token = buildDefaultShareToken({
    website: client?.website,
    fallbackName: client?.name || "seo",
    defaultPrefix: "seo",
  });
  const { data, error } = await seoMonthlyDb
    .from("seo_monthly_shares")
    .insert({
      tenant_id: tenantId,
      client_id: clientId,
      month,
      share_token: token,
      snapshot,
      is_active: true,
      created_by: userId,
    })
    .select("share_token")
    .single();
  if (error) {
    throw error;
  }
  return data.share_token as string;
}
