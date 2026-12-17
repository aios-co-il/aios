import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";
import type { Database, Tables } from "../_shared/database.types.ts";
import { z } from "npm:zod@3.25.76";

// The roles, module permissions and profile of a user in a tenant. The
// profile (name, email) is read only for a member of the tenant, so a caller
// cannot look up people of other organizations; no user means an empty
// context (an internal call that names none).

import { isTenantMemberUsing } from "../_shared/auth/tenant-membership.ts";

const NO_PROFILE = { data: null };

/** Read roles and permissions, and a member-only profile for the tenant. */
export async function getUserContext(
  supabase: SupabaseClient<Database>,
  userId: string | null,
  tenantId: string,
) {
  if (!userId) {
    return {
      user_id: null,
      tenant_id: tenantId,
      display_name: "Unknown",
      email: "",
      roles: [],
      permissions: {},
    };
  }
  const member = await isTenantMemberUsing(tenantId, userId, async () => {
    const { data, error } = await supabase
      .from("tenant_users")
      .select("user_id")
      .eq("tenant_id", tenantId)
      .eq("user_id", userId)
      .limit(1);

    return { data, error };
  });
  const [rolesResult, permissionsResult, profileResult] = await Promise.all([
    supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", userId)
      .eq("tenant_id", tenantId),
    supabase
      .from("user_permissions")
      .select("module, can_access")
      .eq("user_id", userId)
      .eq("tenant_id", tenantId),
    member
      ? supabase
          .from("profiles")
          .select("display_name, email")
          .eq("id", userId)
          .single()
      : NO_PROFILE,
  ]);

  const profile = profileFields.parse(profileResult.data);

  return {
    user_id: userId,
    tenant_id: tenantId,
    display_name: profile.display_name || "Unknown",
    email: profile.email || "",
    roles: (rolesResult.data || []).map((r) => r.role),
    permissions: (permissionsResult.data || []).reduce<
      Record<string, Tables<"user_permissions">["can_access"]>
    >((acc, p) => {
      acc[p.module] = p.can_access;
      return acc;
    }, {}),
  };
}

const profileFields = z
  .object({
    display_name: z.string().nullish().catch(undefined),
    email: z.string().nullish().catch(undefined),
  })
  .catch({});
