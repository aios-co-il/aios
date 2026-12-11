import type { CopyItem } from "./types";
import type { SelectedCopy } from "./useSelectedCopy";
import { errorMessage } from "./copyErrors";
import { sendCopyPrompt } from "./sendCopyPrompt";
import { toast } from "sonner";
import { useState } from "react";

/** Composer text and sending state of the copy studio chat. */
export function useCopyChat(params: {
  selected: CopyItem | null;
  tenantId: string;
  view: SelectedCopy;
  refresh: () => Promise<void>;
}) {
  const [composer, setComposer] = useState("");
  const [sending, setSending] = useState(false);
  const [pendingPrompt, setPendingPrompt] = useState<string | null>(null);

  /** Sends the composer text to Carmen; puts it back in the composer when she fails. */
  async function sendPrompt() {
    const { selected } = params;
    if (!selected || !composer.trim() || sending) {
      return;
    }
    const prompt = composer.trim();
    setComposer("");
    setPendingPrompt(prompt);
    setSending(true);
    try {
      await sendCopyPrompt({
        item: selected,
        tenantId: params.tenantId,
        view: params.view,
        prompt,
      });
      toast.success("הקופי עודכן בעורך");
      await params.refresh();
    } catch (error: unknown) {
      toast.error(errorMessage(error, "כרמן לא הצליחה לכתוב"));
      setComposer(prompt);
    } finally {
      setSending(false);
      setPendingPrompt(null);
    }
  }

  return { composer, setComposer, sending, pendingPrompt, sendPrompt };
}

export type CopyChat = ReturnType<typeof useCopyChat>;
