import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { triggerReplyContent } from "./triggerReply";

export interface ChatMessage {
  role: "user" | "agent";
  content: string;
  timestamp: Date;
}

/**
 * The manual-trigger chat: sends each command to trigger-automation and
 * appends the reply (or the error) as an agent message. The chat is cleared
 * whenever the dialog opens.
 */
export function useManualTrigger(open: boolean, automationId: string) {
  const [commandText, setCommandText] = useState("");
  const [isRunning, setIsRunning] = useState(false);
  const [messages, setMessages] = useState<Array<ChatMessage>>([]);
  const { toast } = useToast();
  const scrollRef = useRef<HTMLDivElement>(null);

  // The flow's steps are read but not used yet; kept so the split changes
  // no request.
  useQuery({
    queryKey: ["automation-flow-steps-agent", automationId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("automation_flow_steps")
        .select("*")
        .eq("automation_id", automationId);
      if (error) {
        throw error;
      }
      return data;
    },
    enabled: open && !!automationId,
  });

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  useEffect(() => {
    if (open) {
      setMessages([]);
      setCommandText("");
    }
  }, [open]);

  function addAgentMessage(content: string) {
    setMessages((prev) => [
      ...prev,
      { role: "agent", content, timestamp: new Date() },
    ]);
  }

  async function handleRun() {
    if (!commandText.trim()) {
      return;
    }
    const currentCommand = commandText.trim();
    setMessages((prev) => [
      ...prev,
      { role: "user", content: currentCommand, timestamp: new Date() },
    ]);
    setCommandText("");
    setIsRunning(true);

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      const userName = user?.email || "משתמש";
      const { data, error } = await supabase.functions.invoke(
        "trigger-automation",
        {
          body: {
            automationId,
            command_text: currentCommand,
            user_name: userName,
          },
        },
      );
      if (error) {
        throw error;
      }
      addAgentMessage(triggerReplyContent(data));
    } catch (err) {
      const message = (err as Error).message;
      toast({
        title: "שגיאה בהפעלת הסוכן",
        description: message,
        variant: "destructive",
      });
      addAgentMessage(`❌ שגיאה: ${message}`);
    } finally {
      setIsRunning(false);
    }
  }

  return {
    commandText,
    setCommandText,
    isRunning,
    messages,
    scrollRef,
    handleRun,
  };
}
