import { TestTube } from "lucide-react";
import {
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface TestFlowHeaderProps {
  automationName: string;
  isWhatsAppTrigger: boolean;
}

/** Title and hint line of the test-flow dialog. */
export function TestFlowHeader({
  automationName,
  isWhatsAppTrigger,
}: TestFlowHeaderProps) {
  return (
    <DialogHeader>
      <DialogTitle className="flex items-center gap-2">
        <TestTube className="h-5 w-5" />
        בדיקה: {automationName}
      </DialogTitle>
      <DialogDescription>
        {isWhatsAppTrigger
          ? "משוך הודעה אחרונה מהווטסאפ או בחר לידים להרצה"
          : "בחר לידים מהמאגר והרץ את האוטומציה על כולם"}
      </DialogDescription>
    </DialogHeader>
  );
}
