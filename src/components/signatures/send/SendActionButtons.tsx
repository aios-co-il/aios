import { Check, Copy, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { WhatsAppIcon } from "./WhatsAppIcon";
import type { SendAction } from "./sendDialogTypes";

interface SendActionButtonsProps {
  busy: SendAction | null;
  lastAction: SendAction | null;
  canAct: boolean;
  canEmail: boolean;
  canWhatsApp: boolean;
  onAction: (action: SendAction) => void;
}

/** Copy the link, email it or send it on WhatsApp. */
export function SendActionButtons({
  busy,
  lastAction,
  canAct,
  canEmail,
  canWhatsApp,
  onAction,
}: SendActionButtonsProps) {
  return (
    <div className="grid gap-2 min-w-0">
      <p className="text-sm font-medium">בחר פעולה</p>

      <Button
        type="button"
        onClick={() => onAction("copy")}
        disabled={!canAct || !!busy}
        className="w-full"
      >
        {lastAction === "copy" && !busy ? (
          <Check className="h-4 w-4 ml-2 shrink-0" />
        ) : (
          <Copy className="h-4 w-4 ml-2 shrink-0" />
        )}
        {busy === "copy" ? "מעתיק קישור..." : "העתק קישור לחתימה"}
      </Button>

      <Button
        type="button"
        variant="secondary"
        onClick={() => onAction("email")}
        disabled={!canAct || !canEmail || !!busy}
        className="w-full"
      >
        <Mail className="h-4 w-4 ml-2 shrink-0" />
        {busy === "email" ? "שולח לאימייל..." : "שלח לאימייל"}
      </Button>

      <Button
        type="button"
        variant="outline"
        onClick={() => onAction("whatsapp")}
        disabled={!canAct || !canWhatsApp || !!busy}
        className="w-full text-green-700 border-green-200"
      >
        <WhatsAppIcon className="h-4 w-4 ml-2 shrink-0" />
        {busy === "whatsapp" ? "פותח וואטסאפ..." : "שלח לוואטסאפ"}
      </Button>
    </div>
  );
}
