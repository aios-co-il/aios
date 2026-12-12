import { userClient } from "../../_shared/supabase-clients.ts";

/** Who asked for the snapshot: a signed-in user, or the system. */
export type Caller = { id: string; system?: boolean };

/**
 * The caller of this request, or null when the bearer token is not a valid
 * session. The service role key, or a service_role JWT of this project
 * (verify_jwt has checked its signature), counts as the system.
 */
export async function authorizeCaller(
  authHeader: string,
  serviceKey: string,
): Promise<Caller | null> {
  if (isServiceRoleAuth(authHeader, serviceKey)) {
    return { id: "system:fetch-ahrefs-snapshot", system: true };
  }
  const {
    data: { user: authUser },
    error: userError,
  } = await userClient(authHeader).auth.getUser();
  if (userError || !authUser) {
    return null;
  }
  return authUser;
}

/** True for the service role key or a service_role JWT of this project. */
function isServiceRoleAuth(
  authHeader: string | null,
  serviceKey: string,
): boolean {
  if (!authHeader) {
    return false;
  }
  if (serviceKey && authHeader === `Bearer ${serviceKey}`) {
    return true;
  }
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
