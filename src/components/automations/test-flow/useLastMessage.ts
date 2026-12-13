import { useState } from "react";
import { useToast } from "@/hooks/use-toast";
import { loadLastMessage } from "./loadLastMessage";
import type { LastMessageData, TestTriggerConfig } from "./types";

/** Pulls the last matching WhatsApp message for a WhatsApp-trigger test. */
export function useLastMessage(
  tenantId: string | null,
  triggerConfig: TestTriggerConfig,
) {
  const { toast } = useToast();
  const [message, setMessage] = useState<LastMessageData | null>(null);
  const [isFetching, setIsFetching] = useState(false);

  async function fetchLastMessage() {
    if (!tenantId) {
      return;
    }
    setIsFetching(true);
    setMessage(null);
    try {
      const loaded = await loadLastMessage(tenantId, triggerConfig);
      if (!loaded) {
        toast({
          title: "לא נמצאה הודעה",
          description: "לא נמצאה הודעה תואמת להגדרות הטריגר",
          variant: "destructive",
        });
        return;
      }
      setMessage(loaded.message);
      toast({
        title: "הודעה נטענה",
        description: `"${loaded.rawText?.substring(0, 50)}..." מ-${loaded.message.sender_name}`,
      });
    } catch (err) {
      toast({
        title: "שגיאה בשליפת הודעה",
        description: (err as Error).message,
        variant: "destructive",
      });
    } finally {
      setIsFetching(false);
    }
  }

  return { message, isFetching, fetchLastMessage, setMessage };
}
