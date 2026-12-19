import { asUuidOrNull } from "../uuid.ts";

/** Check membership through either SDK without exposing its fluent internals. */
export async function isTenantMemberUsing(
  tenantId: string,
  userId: string,
  lookup: () => Promise<{
    data: Array<{ user_id: string }> | null;
    error: { message: string } | null;
  }>,
): Promise<boolean> {
  if (!asUuidOrNull(tenantId) || !asUuidOrNull(userId)) {
    return false;
  }

  const { data, error } = await lookup();
  if (error) {
    throw new Error(`tenant_users lookup failed: ${error.message}`);
  }

  return (data ?? []).length > 0;
}
