import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { EmailMessage } from "./gmailTypes";

/** Opening a message and moving one or many to the trash; the list refetches after each change. */
export function useMessageActions({
  onOpened,
  refetch,
  clearSelection,
}: {
  onOpened: (message: EmailMessage) => void;
  refetch: () => void;
  clearSelection: () => void;
}) {
  const fetchMessage = useMutation({
    mutationFn: async (messageId: string) => {
      const { data, error } = await supabase.functions.invoke("gmail-api", {
        body: { action: "get", messageId },
      });
      if (error) {
        throw error;
      }
      return data as EmailMessage;
    },
    onSuccess: onOpened,
  });

  const trashMutation = useMutation({
    mutationFn: trashMessage,
    onSuccess: () => {
      toast.success("ההודעה נמחקה");
      refetch();
    },
    onError: () => toast.error("שגיאה במחיקת ההודעה"),
  });

  const bulkTrashMutation = useMutation({
    mutationFn: async (ids: Array<string>) => {
      for (const id of ids) {
        await trashMessage(id);
      }
    },
    onSuccess: (_data, ids) => {
      toast.success(`${ids.length} הודעות נמחקו`);
      clearSelection();
      refetch();
    },
    onError: () => toast.error("שגיאה במחיקת הודעות"),
  });

  return {
    openMessage: fetchMessage.mutate,
    trash: trashMutation.mutate,
    bulkTrash: bulkTrashMutation.mutate,
    bulkTrashPending: bulkTrashMutation.isPending,
  };
}

/** Moves one message to the Gmail trash. */
async function trashMessage(messageId: string) {
  const { data, error } = await supabase.functions.invoke("gmail-api", {
    body: { action: "trash", messageId },
  });
  if (error) {
    throw error;
  }
  return data;
}
