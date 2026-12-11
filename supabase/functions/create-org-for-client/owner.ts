import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";
import { ALL_MODULES } from "./org-helpers.ts";

export type OwnerStatus = "existing_user" | "invited" | "no_email";

/**
 * The client's contact becomes owner: an existing user is added to the new
 * tenant, anyone else gets a 7-day owner invitation.
 */
export async function assignOwner(
  admin: SupabaseClient,
  targetTenantId: string,
  owner: {
    email: string | null | undefined;
    name: string | null | undefined;
    tenantName: string;
    invitedBy: string;
  },
): Promise<{ ownerStatus: OwnerStatus; invitedEmail: string | undefined }> {
  const ownerEmail = owner.email;
  const ownerName = owner.name;
  const tenantName = owner.tenantName;
  const userId = owner.invitedBy;
  let ownerStatus: OwnerStatus = "no_email";
  let invitedEmail: string | undefined;

  if (ownerEmail) {
    const { data: profile } = await admin
      .from("profiles")
      .select("id")
      .eq("email", ownerEmail)
      .maybeSingle();

    if (profile) {
      await admin
        .from("tenant_users")
        .upsert(
          { tenant_id: targetTenantId, user_id: profile.id, role: "owner" },
          { onConflict: "tenant_id,user_id" },
        );
      await admin
        .from("user_roles")
        .upsert(
          { user_id: profile.id, role: "owner", tenant_id: targetTenantId },
          { onConflict: "user_id,role,tenant_id" },
        );
      ownerStatus = "existing_user";
    } else {
      const expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + 7);
      await admin.from("invitation_tokens").insert({
        tenant_id: targetTenantId,
        created_by: userId,
        token: crypto.randomUUID(),
        email: ownerEmail,
        expires_at: expiresAt.toISOString(),
        metadata: {
          role: "owner",
          fullName: ownerName,
          tenant_name: tenantName,
          modulePermissions: ALL_MODULES,
        },
      });
      ownerStatus = "invited";
      invitedEmail = ownerEmail;
    }
  }

  return { ownerStatus, invitedEmail };
}
