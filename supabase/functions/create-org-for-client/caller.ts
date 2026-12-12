import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";
import { json } from "./respond.ts";

export type Caller = {
  user: { id: string };
  token: string;
  // deno-lint-ignore no-explicit-any
  userRoles: Array<any> | null;
  isSuperAdmin: boolean;
};

/** The signed-in caller, their roles and whether they are a super admin. */
export async function authenticateCaller(
  admin: SupabaseClient,
  req: Request,
): Promise<Caller | Response> {
  const authHeader = req.headers.get("authorization");
  if (!authHeader) {
    return json({ error: "Missing authorization header" }, 401);
  }
  const token = authHeader.replace("Bearer ", "");
  const {
    data: { user },
    error: authErr,
  } = await admin.auth.getUser(token);
  if (authErr || !user) {
    return json({ error: "Unauthorized" }, 401);
  }

  const { data: userRoles } = await admin
    .from("user_roles")
    .select("role, tenant_id")
    .eq("user_id", user.id);

  const isSuperAdmin = (userRoles || []).some(
    (r: any) => r.role === "super_admin",
  );

  return { user, token, userRoles, isSuperAdmin };
}
