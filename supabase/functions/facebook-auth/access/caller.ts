import { bearerToken } from "../../_shared/automation-run-auth.ts";
import { tenantUserAccess } from "../../_shared/auth/tenant-access.ts";
import { type FbDb, jsonResponse } from "../context.ts";

/** The signed-in user's id from the request's JWT, or the 401 to send. */
export async function signedInUser(
  req: Request,
  supabase: FbDb,
): Promise<string | Response> {
  const token = bearerToken(req.headers.get("Authorization"));
  if (!token) {
    return jsonResponse({ error: "Unauthorized" }, 401);
  }
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser(token);
  if (error || !user) {
    return jsonResponse({ error: "Unauthorized" }, 401);
  }
  return user.id;
}

/** Null when the user may act for the tenant (a member or a super admin), else the 403 to send. */
export async function refuseOutsider(
  supabase: FbDb,
  tenantId: string | null | undefined,
  userId: string,
): Promise<Response | null> {
  if (tenantId) {
    const access = await tenantUserAccess(supabase, tenantId, userId);
    if (access.member || access.superAdmin) {
      return null;
    }
  }
  return jsonResponse({ error: "Forbidden" }, 403);
}
