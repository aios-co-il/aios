import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  blockSenderAndSubject,
  type CurrentOwner,
  fileMessage,
  fileSubject,
  insertBlockedSender,
  writeOwner,
} from "./gmailWrites";
import type { EmailMessage } from "./gmailTypes";

/** Blocking senders and filing messages under categories, one at a time or in bulk. */
export function useSenderAndCategoryActions(
  current: CurrentOwner,
  listed: Array<EmailMessage> | undefined,
  clearSelection: () => void,
) {
  const queryClient = useQueryClient();
  const { userId } = current;

  /** Refetches the given per-user Gmail settings. */
  function invalidate(...keys: Array<string>) {
    for (const key of keys) {
      queryClient.invalidateQueries({ queryKey: [key, userId] });
    }
  }

  const blockSender = useMutation({
    mutationFn: ({ email, subject }: { email: string; subject?: string }) =>
      blockSenderAndSubject(writeOwner(current), email, subject),
    onSuccess: () => {
      invalidate("gmail-blocked-senders");
      toast.success("השולח וכל השולחים עם אותו נושא נחסמו");
    },
    onError: () => toast.error("שגיאה בחסימת שולח"),
  });

  const bulkBlock = useMutation({
    mutationFn: async (emails: Array<string>) => {
      const owner = writeOwner(current);
      for (const email of [...new Set(emails)]) {
        await insertBlockedSender(owner, email);
      }
    },
    onSuccess: () => {
      invalidate("gmail-blocked-senders");
      clearSelection();
      toast.success("שולחים נחסמו");
    },
  });

  const bulkAssignCategory = useMutation({
    mutationFn: async ({
      ids,
      categoryId,
    }: {
      ids: Array<string>;
      categoryId: string;
    }) => {
      const owner = writeOwner(current);
      for (const messageId of ids) {
        await fileMessage(owner, messageId, categoryId);
      }
    },
    onSuccess: () => {
      invalidate("gmail-message-categories");
      clearSelection();
      toast.success("קטגוריה עודכנה");
    },
  });

  const assignCategory = useMutation({
    mutationFn: ({
      messageId,
      categoryId,
    }: {
      messageId: string;
      categoryId: string;
    }) =>
      fileSubject(
        writeOwner(current),
        listed?.find((m) => m.id === messageId),
        messageId,
        categoryId,
      ),
    onSuccess: () => {
      invalidate("gmail-message-categories", "gmail-category-rules");
      toast.success("קטגוריה עודכנה לכל האימיילים עם אותו נושא");
    },
  });

  return {
    blockSender: blockSender.mutate,
    bulkBlock: bulkBlock.mutate,
    assignCategory: assignCategory.mutate,
    bulkAssignCategory: bulkAssignCategory.mutate,
  };
}
