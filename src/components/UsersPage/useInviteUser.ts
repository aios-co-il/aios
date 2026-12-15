import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { UserRole } from "@/hooks/useUserRole";

/** What the invite dialog sends for one new member. */
export interface InviteRequest {
  email: string;
  fullName?: string;
  role: UserRole;
  agencyIds: Array<string>;
  clientIds: Array<string>;
  modulePermissions: Array<string>;
  campaignerId?: string;
  salesPersonId?: string;
}

/** Where the invitation goes and what happens after it. */
interface InviteTarget {
  tenantId: string | null | undefined;
  /** Organizations picked in the dialog, used when several can be chosen. */
  selectedTenantIds: Array<string>;
  multiTenant: boolean;
  currentUserTenantId: string | null | undefined;
  onSent: () => void;
  /** The email in the form, offered for removal when it is already a member. */
  email: string;
  onRemoveExisting: (email: string) => void;
}

/** Invites a member to one or more organizations through invite-user. */
export function useInviteUser(target: InviteTarget) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (request: InviteRequest) => sendInvitations(request, target),
    onSuccess: async (data) => {
      await queryClient.invalidateQueries({
        queryKey: ["users-with-roles", target.tenantId],
      });
      await queryClient.refetchQueries({
        queryKey: ["users-with-roles", target.tenantId],
      });

      if (data.addedCount > 1) {
        toast.success(
          `המשתמש נוסף ל-${data.addedCount} ארגונים${data.emailSent ? " ומייל הזמנה נשלח" : ""}`,
        );
      } else if (data.emailSent) {
        toast.success("הזמנה נשלחה בהצלחה למייל המשתמש");
      } else {
        toast.success("המשתמש נוסף לארגון בהצלחה");
      }

      target.onSent();
    },
    onError: (error: Error) => {
      if (error.message === "EMAIL_EXISTS") {
        offerToRemoveExisting(target.email, target.onRemoveExisting);
      } else {
        toast.error("שגיאה בשליחת הזמנה: " + error.message);
      }
    },
  });
}

/** Offers to remove the member who already holds the email. */
function offerToRemoveExisting(
  email: string,
  onRemoveExisting: (email: string) => void,
) {
  toast.error("המשתמש כבר רשום במערכת", {
    action: {
      label: "מחק משתמש קיים",
      onClick: () => {
        if (window.confirm(`האם להסיר את ${email} מהארגון?`)) {
          onRemoveExisting(email);
        }
      },
    },
  });
}

/** Tenant list — current org first, then additional selections. */
function resolveInviteTenantIds(target: InviteTarget): Array<string> {
  const { tenantId, selectedTenantIds } = target;
  if (target.multiTenant) {
    if (selectedTenantIds.length === 0) {
      throw new Error("יש לבחור לפחות ארגון אחד");
    }
    return [
      ...(tenantId && selectedTenantIds.includes(tenantId) ? [tenantId] : []),
      ...selectedTenantIds.filter((id) => id !== tenantId),
    ];
  }
  const singleTenantId = target.currentUserTenantId || tenantId;
  if (!singleTenantId) {
    throw new Error("לא נמצא ארגון פעיל");
  }
  return [singleTenantId];
}

/**
 * Invites the member to each organization in turn. Team links, agencies and
 * clients apply to the current organization only, and one email is sent.
 */
async function sendInvitations(request: InviteRequest, target: InviteTarget) {
  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session) {
    throw new Error("No active session");
  }

  const { tenantId } = target;
  const inviteTenantIds = resolveInviteTenantIds(target);

  const results: Array<{ tenantId: string; success: boolean; error?: string }> =
    [];
  let emailSent = false;
  let addedCount = 0;

  for (const targetTenantId of inviteTenantIds) {
    const isPrimaryTenant = targetTenantId === tenantId;

    const { data, error } = await supabase.functions.invoke("invite-user", {
      body: {
        email: request.email,
        fullName: request.fullName,
        role: request.role,
        agencyIds: isPrimaryTenant ? request.agencyIds : [],
        clientIds: isPrimaryTenant ? request.clientIds : [],
        modulePermissions: request.modulePermissions,
        campaignerId: isPrimaryTenant ? request.campaignerId : undefined,
        salesPersonId: isPrimaryTenant ? request.salesPersonId : undefined,
        tenantId: targetTenantId,
        baseUrl: window.location.origin,
        skipEmail: emailSent,
        updateProfileTeamLinks: isPrimaryTenant,
      },
      headers: {
        Authorization: `Bearer ${session.access_token}`,
      },
    });

    if (error) {
      throw error;
    }

    if (data.error === "EMAIL_EXISTS_IN_TENANT") {
      results.push({
        tenantId: targetTenantId,
        success: false,
        error: data.error,
      });
      continue;
    }

    if (!data.success) {
      throw new Error(data.error || data.message || "שגיאה לא ידועה");
    }

    results.push({ tenantId: targetTenantId, success: true });
    addedCount++;
    if (data.emailSent) {
      emailSent = true;
    }
  }

  if (addedCount === 0) {
    throw new Error("EMAIL_EXISTS");
  }

  return {
    results,
    emailSent,
    addedCount,
    invitationLink: `${window.location.origin}/auth`,
  };
}
