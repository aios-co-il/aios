/** The user a summary is filed under: the one given, else the tenant's first owner or admin. */
export async function resolveSummaryUserId(
  // deno-lint-ignore no-explicit-any
  admin: any,
  tenantId: string,
  preferred?: string | null,
): Promise<string | null> {
  if (preferred) {
    return preferred;
  }
  const { data } = await admin
    .from("user_roles")
    .select("user_id")
    .eq("tenant_id", tenantId)
    .in("role", ["owner", "admin"])
    .limit(1)
    .maybeSingle();
  return data?.user_id ?? null;
}
