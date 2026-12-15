/** True for the pulse cron secret, the service role key or a service_role JWT of this project. */
export function bearerAuthorized(authHeader: string | null): boolean {
  if (!authHeader) {
    return false;
  }
  const cronSecret = Deno.env.get("CAMPAIGN_PULSE_CRON_SECRET");
  if (cronSecret && authHeader === `Bearer ${cronSecret}`) {
    return true;
  }
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  if (serviceKey && authHeader === `Bearer ${serviceKey}`) {
    return true;
  }
  // Accept any service_role JWT for this project (keys can differ between
  // callers / rotated secrets while still being valid for the same ref).
  const token = authHeader.replace(/^Bearer\s+/i, "").trim();
  try {
    const payloadPart = token.split(".")[1];
    if (!payloadPart) {
      return false;
    }
    const normalized = payloadPart.replace(/-/g, "+").replace(/_/g, "/");
    const padded = normalized + "=".repeat((4 - (normalized.length % 4)) % 4);
    const payload = JSON.parse(atob(padded));
    const projectRef =
      Deno.env.get("SUPABASE_PROJECT_ID") || "nzuaubfalileuihehlso";
    return (
      payload?.role === "service_role" &&
      (!payload?.ref || payload.ref === projectRef)
    );
  } catch {
    return false;
  }
}
