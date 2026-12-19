import type { Database } from "../../_shared/database.types.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import { trustedInternalCron } from "../../_shared/auth/edge-caller-auth.ts";

/** Who called: the internal cron, or a signed-in user (null when neither). */
export type Caller = { internalCron: boolean; userId: string | null };

/** The caller's client (their JWT, RLS applies) and the service-role client. */
export function requestClients(req: Request) {
  const supabase = createClient<Database>(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_ANON_KEY") ?? "",
    {
      global: {
        headers: { Authorization: req.headers.get("Authorization")! },
      },
    },
  );
  // Service-role client for writes (bypass RLS - tables can be in different tenants than the requester)
  const supabaseAdmin = createClient<Database>(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
  );
  return { supabase, supabaseAdmin };
}

/**
 * The internal cron (AIO-239: the body flag counts only from the
 * service-role bearer) or the signed-in user; null when the caller is
 * neither.
 */
export async function callerOf(
  req: Request,
  requestBody: unknown,
  supabase: ReturnType<typeof requestClients>["supabase"],
): Promise<Caller | null> {
  const internalCron = trustedInternalCron(
    requestBody,
    req.headers.get("Authorization"),
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"),
  );
  if (internalCron) {
    return { internalCron, userId: null };
  }
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) {
    return null;
  }
  return { internalCron, userId: user.id };
}
