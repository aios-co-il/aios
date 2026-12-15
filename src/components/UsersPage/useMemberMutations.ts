import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { DeleteMemberResult } from "@functions/_shared/user-admin/member-results.ts";
import { invokeEdgeFunction } from "@/lib/edgeFunctionInvoke";
import { MEMBER_LIST_KEYS } from "./useMemberActivation";

/** Removing a member from the organization and resending their invitation. */
export function useMemberMutations(tenantId: string | null | undefined) {
  const queryClient = useQueryClient();

  const deleteUserMutation = useMutation({
    mutationFn: async ({
      userId,
      email,
    }: {
      userId?: string;
      email?: string;
    }) => {
      if (!tenantId) {
        throw new Error("לא נמצא ארגון פעיל");
      }

      return invokeEdgeFunction<DeleteMemberResult>("delete-user", {
        userId,
        email,
        tenantId,
      });
    },
    onSuccess: async (result) => {
      await Promise.all(
        MEMBER_LIST_KEYS.map((queryKey) =>
          queryClient.invalidateQueries({ queryKey }),
        ),
      );
      toast.success(
        result.accountDeleted
          ? "המשתמש נמחק; העדכונים שלו נשארים בהיסטוריה"
          : "המשתמש הוסר מהארגון; העדכונים שלו נשארים בהיסטוריה",
      );
    },
    onError: (error: Error) => {
      toast.error("שגיאה במחיקת משתמש: " + error.message);
    },
  });

  const resendInviteMutation = useMutation({
    mutationFn: ({ email }: { email: string }) =>
      resendInvitation(email, tenantId),
    onSuccess: (data) => {
      if (data.invitationLink) {
        toast.success(`הזמנה נשלחה מחדש! לינק ההזמנה: ${data.invitationLink}`);
      } else {
        toast.success("הזמנה נשלחה מחדש בהצלחה");
      }
    },
    onError: (error: Error) => {
      toast.error("שגיאה בשליחת הזמנה מחדש: " + error.message);
    },
  });

  return {
    deleteUser: deleteUserMutation.mutate,
    deletePending: deleteUserMutation.isPending,
    resendInvite: resendInviteMutation.mutate,
    resendPending: resendInviteMutation.isPending,
  };
}

/** Sends the invitation email again through invite-user. */
async function resendInvitation(
  email: string,
  tenantId: string | null | undefined,
) {
  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session) {
    throw new Error("No active session");
  }

  const { data, error } = await supabase.functions.invoke("invite-user", {
    body: {
      email,
      resend: true,
      tenantId,
      baseUrl: window.location.origin,
    },
    headers: {
      Authorization: `Bearer ${session.access_token}`,
    },
  });

  if (error) {
    throw error;
  }
  if (!data.success) {
    throw new Error(data.error);
  }

  return data;
}
