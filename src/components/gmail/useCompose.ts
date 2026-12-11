import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { extractEmail } from "./gmailFormat";
import type { EmailMessage } from "./gmailTypes";

/** The compose dialog's fields and sending, as a new email or a reply in the open message's thread. */
export function useCompose(
  selectedMessage: EmailMessage | null,
  refetch: () => void,
) {
  const [isOpen, setIsOpen] = useState(false);
  const [to, setTo] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [replyMode, setReplyMode] = useState(false);

  const sendMutation = useMutation({
    mutationFn: async () => {
      const request: Record<string, string> = {
        action: "send",
        to,
        subject,
        body,
      };
      if (replyMode && selectedMessage) {
        request.inReplyTo = selectedMessage.id;
        request.threadId = selectedMessage.threadId;
      }
      const { data, error } = await supabase.functions.invoke("gmail-api", {
        body: request,
      });
      if (error) {
        throw error;
      }
      return data;
    },
    onSuccess: () => {
      toast.success("המייל נשלח בהצלחה!");
      setIsOpen(false);
      setTo("");
      setSubject("");
      setBody("");
      setReplyMode(false);
      refetch();
    },
    onError: () => toast.error("שגיאה בשליחת המייל"),
  });

  /** Opens an empty new email. */
  function composeNew() {
    setReplyMode(false);
    setTo("");
    setSubject("");
    setBody("");
    setIsOpen(true);
  }

  /** Opens a reply to the message's sender with "Re:" on its subject. */
  function reply(msg: EmailMessage) {
    setReplyMode(true);
    setTo(extractEmail(msg.from));
    setSubject(`Re: ${msg.subject}`);
    setBody("");
    setIsOpen(true);
  }

  return {
    isOpen,
    setIsOpen,
    to,
    setTo,
    subject,
    setSubject,
    body,
    setBody,
    replyMode,
    composeNew,
    reply,
    send: () => sendMutation.mutate(),
    sending: sendMutation.isPending,
  };
}

/** The compose dialog's state and actions. */
export type Compose = ReturnType<typeof useCompose>;
