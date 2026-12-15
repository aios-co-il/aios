import { jsonResponse, type SyncDb } from "../context.ts";

/** Who asked for the sync: the internal cron (trusted, no user) or a signed-in user. */
export type Caller = { userId: string | null; trusted: boolean };

/**
 * The caller, or the 401 to send. The internal cron must send
 * x-internal-cron: true AND the service-role bearer token.
 */
export async function resolveCaller(
  req: Request,
  supabase: SyncDb,
): Promise<Caller | Response> {
  const isInternalCron = req.headers.get("x-internal-cron") === "true";
  const authHeader = req.headers.get("Authorization") || "";
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  const hasServiceRole =
    !!serviceRoleKey && authHeader === `Bearer ${serviceRoleKey}`;
  if (isInternalCron && hasServiceRole) {
    // System cron: created_by must be NULL (placeholder UUID violates FK to auth.users)
    return { userId: null, trusted: true };
  }

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) {
    return jsonResponse({ error: "Unauthorized" }, 401);
  }
  return { userId: user.id, trusted: false };
}
