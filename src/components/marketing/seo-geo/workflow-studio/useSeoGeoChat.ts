import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

/** Carmen's SEO/GEO chat: the draft, the log, and the send that reloads after actions. */
export function useSeoGeoChat(workItemId: string, invalidate: () => void) {
  const [chatInput, setChatInput] = useState("");
  const [chatLog, setChatLog] = useState<
    Array<{ role: "user" | "assistant"; text: string }>
  >([]);
  const [chatBusy, setChatBusy] = useState(false);
  async function sendChat() {
    if (!chatInput.trim()) {
      return;
    }
    const msg = chatInput.trim();
    setChatInput("");
    setChatLog((prev) => [...prev, { role: "user", text: msg }]);
    setChatBusy(true);
    try {
      const { data, error } = await supabase.functions.invoke(
        "marketing-seo-chat",
        { body: { work_item_id: workItemId, message: msg } },
      );
      if (error) {
        throw error;
      }
      if (data?.error) {
        throw new Error(data.error);
      }
      setChatLog((prev) => [...prev, { role: "assistant", text: data.reply }]);
      if (data.actions?.length) {
        invalidate();
      }
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : "צ'אט נכשל");
    } finally {
      setChatBusy(false);
    }
  }
  return { chatInput, setChatInput, chatLog, chatBusy, sendChat };
}
