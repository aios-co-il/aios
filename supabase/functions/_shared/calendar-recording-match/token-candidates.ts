/* eslint-disable @typescript-eslint/no-explicit-any -- Supabase Edge client is dynamically imported. */
const MAX_CALENDAR_TOKENS = 5;

/**
 * Calendar tokens to read: the preferred user first, then the tenant's users
 * and active campaigners, and the recording host's token; at most five, none
 * that needs reconnecting.
 */
// deno-lint-ignore no-explicit-any
export async function calendarTokenCandidates(
  admin: any,
  opts: {
    tenantId: string;
    preferredUserId?: string | null;
    hostEmail?: string | null;
  },
): Promise<Array<any>> {
  const userIds: Array<string> = [];
  if (opts.preferredUserId) {
    userIds.push(opts.preferredUserId);
  }

  const [{ data: tenantUsers }, { data: campaigners }] = await Promise.all([
    admin
      .from("tenant_users")
      .select("user_id")
      .eq("tenant_id", opts.tenantId)
      .limit(30),
    admin
      .from("campaigners")
      .select("id")
      .eq("tenant_id", opts.tenantId)
      .eq("active", true)
      .limit(30),
  ]);
  userIds.push(
    ...(tenantUsers || []).map((row: { user_id: string }) => row.user_id),
  );

  const campaignerIds = (campaigners || []).map(
    (row: { id: string }) => row.id,
  );
  if (campaignerIds.length > 0) {
    const { data: profiles } = await admin
      .from("profiles")
      .select("id")
      .in("campaigner_id", campaignerIds);
    userIds.push(...(profiles || []).map((row: { id: string }) => row.id));
  }

  const uniqueUserIds = [...new Set(userIds.filter(Boolean))];
  let tokens: Array<any> = [];
  if (uniqueUserIds.length > 0) {
    const { data } = await admin
      .from("calendar_tokens")
      .select(
        "user_id, access_token, refresh_token, expires_at, google_email, needs_reconnect",
      )
      .in("user_id", uniqueUserIds)
      .limit(30);
    tokens = data || [];
  }

  const hostEmail = (opts.hostEmail || "").trim().toLowerCase();
  if (hostEmail) {
    // Only a token of one of the tenant's own users (all of them, not the
    // 30 read above), matched on the exact email.
    const { data: allTenantUsers } = await admin
      .from("tenant_users")
      .select("user_id")
      .eq("tenant_id", opts.tenantId);
    const hostScope = [
      ...new Set([
        ...uniqueUserIds,
        ...(allTenantUsers || []).map(
          (row: { user_id: string }) => row.user_id,
        ),
      ]),
    ].filter(Boolean);
    const { data: tenantTokens } =
      hostScope.length > 0
        ? await admin
            .from("calendar_tokens")
            .select(
              "user_id, access_token, refresh_token, expires_at, google_email, needs_reconnect",
            )
            .in("user_id", hostScope)
        : { data: [] };
    const hostToken = (tenantTokens || []).find(
      (token: { google_email?: string | null }) =>
        (token.google_email || "").trim().toLowerCase() === hostEmail,
    );
    if (
      hostToken &&
      !tokens.some((token) => token.user_id === hostToken.user_id)
    ) {
      tokens.unshift(hostToken);
    }
  }

  const priority = new Map<string, number>();
  if (opts.preferredUserId) {
    priority.set(opts.preferredUserId, 0);
  }
  return tokens
    .filter((token) => !token.needs_reconnect)
    .sort(
      (a, b) => (priority.get(a.user_id) ?? 1) - (priority.get(b.user_id) ?? 1),
    )
    .slice(0, MAX_CALENDAR_TOKENS);
}
