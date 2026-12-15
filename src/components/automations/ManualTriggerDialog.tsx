import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ChatMessageList } from "./manual-trigger/ChatMessageList";
import { CommandInput } from "./manual-trigger/CommandInput";
import { useManualTrigger } from "./manual-trigger/useManualTrigger";

interface ManualTriggerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  automationId: string;
  automationName: string;
}

/** Runs an automation by hand with a typed command, as a small chat. */
export function ManualTriggerDialog({
  open,
  onOpenChange,
  automationId,
  automationName,
}: ManualTriggerDialogProps) {
  const chat = useManualTrigger(open, automationId);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="sm:max-w-lg max-h-[80vh] flex flex-col"
        dir="rtl"
      >
        <DialogHeader>
          <DialogTitle>הפעלה ידנית - {automationName}</DialogTitle>
          <DialogDescription>
            כתוב הוראות לסוכן AI והוא יבצע אותן
          </DialogDescription>
        </DialogHeader>
        <ChatMessageList
          messages={chat.messages}
          isRunning={chat.isRunning}
          scrollRef={chat.scrollRef}
        />
        <CommandInput
          value={chat.commandText}
          onChange={chat.setCommandText}
          isRunning={chat.isRunning}
          onRun={chat.handleRun}
        />
      </DialogContent>
    </Dialog>
  );
}
