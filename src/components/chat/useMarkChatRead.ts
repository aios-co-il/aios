import { useEffect, useRef } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { markChatMessagesRead, type ChatThread } from "./markChatMessagesRead";
import { removeContactTag } from "./removeContactTag";

/** The open chat, as `ChatView` knows it. */
interface OpenChat {
  contactId: string;
  contactType: ChatThread["contactType"];
  senderPhone: string | undefined;
  threadPhone: string | null | undefined;
  /** The organization the messages belong to; the contact's own one for a shared contact. */
  messagesTenantId: string | null | undefined;
  /** The organization on screen, whose chat list and tags are refreshed. */
  tenantId: string | null | undefined;
}

/** The loaded message fields that decide whether to mark. */
interface LoadedMessage {
  id: string;
  direction: string;
  sender_phone: string | null;
}

/** One mark of a thread, known by its newest inbound message, read or not. */
interface MarkAttempt {
  thread: string;
  newestInboundId: string | undefined;
  shownPhones: ChatThread["shownPhones"];
}

/**
 * Returns the callback to run on each load of the open chat's messages, newest
 * first; it marks the thread as read. The loads repeat every 5 seconds, so a
 * mark that is running or failed is not sent again until another chat opens or
 * a new message arrives: repeats of a slow update kept the database busy
 * (aios#2509).
 */
export function useMarkChatRead(chat: OpenChat) {
  const { contactId, contactType, messagesTenantId } = chat;
  const unfinished = useRef<MarkAttempt | null>(null);
  const { mutate } = useMarkReadMutation(chat);
  const thread = `${messagesTenantId}:${contactType}:${contactId}`;

  // Coming back to a chat tries again, even if no other chat loaded in between.
  useEffect(() => {
    unfinished.current = null;
  }, [thread]);

  return (messages: Array<LoadedMessage>) => {
    const attempt: MarkAttempt = {
      thread,
      newestInboundId: messages.find(isInbound)?.id,
      shownPhones: messages.map((message) => message.sender_phone),
    };
    if (isSameMark(unfinished.current, attempt)) {
      return;
    }
    unfinished.current = attempt;
    mutate(attempt.shownPhones, {
      onSuccess: () => {
        unfinished.current = null;
      },
    });
  };
}

/** Marks the thread's messages as read and takes the "unread" tag off its contact. */
function useMarkReadMutation(chat: OpenChat) {
  const queryClient = useQueryClient();
  const { contactId, contactType, threadPhone, messagesTenantId, tenantId } =
    chat;

  return useMutation({
    mutationFn: async (shownPhones: ChatThread["shownPhones"]) => {
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user || !messagesTenantId) {
        return;
      }
      const hasThread = await markChatMessagesRead(supabase, {
        tenantId: messagesTenantId,
        contactId,
        contactType,
        phone: threadPhone,
        shownPhones,
      });
      if (hasThread && tenantId) {
        await removeUnreadTag(tenantId, chat);
      }
    },
    onError: (error) => {
      console.error("[chat] marking the chat as read failed", error);
    },
    onSettled: () => {
      for (const list of [
        "active-chats",
        "unknown-contacts",
        "contact-tags-for-list",
      ]) {
        queryClient.invalidateQueries({ queryKey: [list, tenantId] });
      }
    },
  });
}

/** Takes the tenant's "unread" tag (found by name) off the contact, for every user. */
async function removeUnreadTag(tenantId: string, chat: OpenChat) {
  const { contactId, contactType, senderPhone } = chat;
  if (
    contactType === "telegram" ||
    (contactType === "unknown" && !senderPhone)
  ) {
    return;
  }
  const { data: unreadTag, error } = await supabase
    .from("chat_tags")
    .select("id")
    .eq("tenant_id", tenantId)
    .or("name.ilike.%לא נקרא%,name.ilike.%unread%")
    .maybeSingle();
  if (error) {
    throw error;
  }
  if (unreadTag) {
    await removeContactTag(supabase, tenantId, unreadTag.id, {
      type: contactType,
      id: contactId,
      senderPhone,
    });
  }
}

/** Whether the contact sent the message. */
function isInbound(message: LoadedMessage) {
  return message.direction === "inbound";
}

/** Whether both marks are for the same thread with no newer inbound message. */
function isSameMark(previous: MarkAttempt | null, next: MarkAttempt) {
  return (
    previous?.thread === next.thread &&
    previous.newestInboundId === next.newestInboundId
  );
}
