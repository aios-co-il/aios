/** Who create_signature_document works for, when they may open the org's signatures. */
import { tenantUserAccess } from "../../_shared/auth/tenant-access.ts";
import type { ToolExecutionContext } from "../tool-context.ts";
import { ringUserId as certainUserId } from "./phone-ring-user.ts";

export type SignatureAuthor = {
  tenantId: string;
  userId: string;
  name: string | null;
  email: string | null;
};

/**
 * The person asking, by the rules of the signatures screen: a member of the org whom its managers
 * gave the screen, a manager, or a super admin. The service client skips the tables' policies, so
 * the rules are applied here. A WhatsApp sender whose phone is not that member's own is refused.
 */
export async function signatureAuthor(
  context: ToolExecutionContext,
): Promise<SignatureAuthor> {
  const { supabase, tenantId } = context;
  const userId = await certainUserId(context);
  if (!userId) {
    throw new Error("it isn't certain who is asking, so nothing was created");
  }
  const access = await tenantUserAccess(supabase, tenantId, userId);
  const allowed =
    access.superAdmin ||
    (access.member &&
      (context.isManagerRole || (await hasSignaturesScreen(context, userId))));
  if (!allowed) {
    throw new Error("no access to this organization's signatures");
  }

  // tenant-scope: one row per auth user, and the user's access to the tenant was checked above.
  const { data, error } = await supabase
    .from("profiles")
    .select("full_name, email")
    .eq("id", userId)
    .maybeSingle();
  if (error) {
    throw new Error(`the profile was not read: ${error.message}`);
  }
  return {
    tenantId,
    userId,
    name: data?.full_name ?? null,
    email: data?.email ?? null,
  };
}

/** Whether the member was given the signatures screen (useUserPermissions). */
async function hasSignaturesScreen(
  { supabase, tenantId }: ToolExecutionContext,
  userId: string,
): Promise<boolean> {
  const { data, error } = await supabase
    .from("user_permissions")
    .select("can_access")
    .eq("tenant_id", tenantId)
    .eq("user_id", userId)
    .eq("module", "signatures")
    .limit(1);
  if (error) {
    throw new Error(`the permissions were not read: ${error.message}`);
  }
  return data?.[0]?.can_access === true;
}
