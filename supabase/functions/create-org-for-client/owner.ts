import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";
import { sendInvitationEmailViaResend } from "../_shared/user-invite/invitation-email.ts";
import { ALL_MODULES } from "./org-helpers.ts";

export type OwnerStatus = "existing_user" | "invited" | "no_email";

/**
 * The client's contact becomes owner: an existing user is added to the new
 * tenant; anyone else gets an invite link (Resend + auth generateLink), matching invite-user.
 */
export async function assignOwner(
  admin: SupabaseClient,
  targetTenantId: string,
  owner: {
    email: string | null | undefined;
    name: string | null | undefined;
    tenantName: string;
    invitedBy: string;
    appOrigin: string;
    warnings: Array<string>;
  },
): Promise<{
  ownerStatus: OwnerStatus;
  invitedEmail: string | undefined;
  invitationUrl: string | undefined;
}> {
  const ownerEmail = owner.email?.trim();
  const ownerName = owner.name;
  const tenantName = owner.tenantName;
  const userId = owner.invitedBy;
  const authRedirect = `${owner.appOrigin}/auth`;
  let ownerStatus: OwnerStatus = "no_email";
  let invitedEmail: string | undefined;
  let invitationUrl: string | undefined;

  if (ownerEmail) {
    const normalized = ownerEmail.toLowerCase();
    const { data: profile } = await admin
      .from("profiles")
      .select("id")
      .ilike("email", normalized)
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

      const { data: invitation, error: tokenErr } = await admin
        .from("invitation_tokens")
        .insert({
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
        })
        .select("id")
        .single();

      if (tokenErr || !invitation) {
        throw new Error(
          "Failed to create invitation: " + (tokenErr?.message || "unknown"),
        );
      }

      const inviteLinkData = await admin.auth.admin.generateLink({
        type: "invite",
        email: ownerEmail,
        options: {
          redirectTo: authRedirect,
          data: { invitation_id: invitation.id },
        },
      });

      if (inviteLinkData.error) {
        throw new Error(
          inviteLinkData.error.message ||
            "Failed to generate owner invite link",
        );
      }

      const actionLink = inviteLinkData.data?.properties?.action_link;
      if (!actionLink) {
        throw new Error("No invitation link generated for owner");
      }

      const newUserId = inviteLinkData.data?.user?.id;
      if (newUserId) {
        await admin.from("profiles").upsert(
          {
            id: newUserId,
            email: ownerEmail,
            full_name: ownerName || null,
            status: "pending",
          },
          { onConflict: "id" },
        );
        await admin
          .from("user_roles")
          .upsert(
            { user_id: newUserId, role: "owner", tenant_id: targetTenantId },
            { onConflict: "user_id,role,tenant_id" },
          );
        await admin
          .from("tenant_users")
          .upsert(
            { tenant_id: targetTenantId, user_id: newUserId, role: "owner" },
            { onConflict: "tenant_id,user_id" },
          );
      }

      try {
        await sendInvitationEmailViaResend(
          ownerEmail,
          actionLink,
          tenantName,
          ownerName,
        );
      } catch (emailErr: any) {
        owner.warnings.push(
          "owner_invite_email: " + (emailErr?.message || "send failed"),
        );
      }

      ownerStatus = "invited";
      invitedEmail = ownerEmail;
      invitationUrl = actionLink;
    }
  }

  return { ownerStatus, invitedEmail, invitationUrl };
}
