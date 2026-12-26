import { useState } from "react";
import { Copy, Loader2, Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { useCurrentTenant } from "@/hooks/useCurrentTenant";
import { type CrmContact, sendCrmWhatsapp } from "@/lib/sendCrmWhatsapp";

/** Why a send was skipped, in the words the toast shows. */
const SKIPPED: Record<string, string> = {
  no_phone: "אין מספר טלפון בכרטיס",
  no_integration: "אין קו וואטסאפ מחובר שאפשר לשלוח ממנו",
  no_user: "צריך להתחבר מחדש",
};

/**
 * The onboarding link as a WhatsApp draft: the user reads and edits it, then sends it from the
 * card's CRM line or copies it. Nothing goes out before "שלח בוואטסאפ" is pressed.
 */
export function OnboardingSendDialog({
  url,
  contact,
  onClose,
}: {
  url: string;
  contact: CrmContact;
  onClose: () => void;
}) {
  const { tenantId } = useCurrentTenant();
  const [message, setMessage] = useState(
    `היי! כדי שנכיר את העסק ונבנה לך תוכנית, הכנו שיחת היכרות קצרה עם לילו. אפשר לענות בכתב או בהקלטה, בזמן שנוח לך:\n${url}`,
  );
  const [sending, setSending] = useState(false);

  async function send() {
    if (!tenantId || !message.includes(url)) {
      toast.error("ההודעה צריכה לכלול את הקישור");
      return;
    }
    setSending(true);
    try {
      const result = await sendCrmWhatsapp({ contact, tenantId, message });
      if (result.ok) {
        toast.success("קישור האונבורדינג נשלח בוואטסאפ");
        onClose();
        return;
      }
      toast.error("ההודעה לא נשלחה", {
        description: result.skipped
          ? (SKIPPED[result.skipped] ?? result.skipped)
          : result.error,
      });
    } finally {
      setSending(false);
    }
  }

  async function copy() {
    await navigator.clipboard.writeText(url).catch(() => undefined);
    toast.success("הקישור הועתק", { description: url });
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent dir="rtl">
        <DialogHeader>
          <DialogTitle>שליחת אונבורדינג</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">
          התשובות ייכנסו לכרטיס {contact.kind === "client" ? "הלקוח" : "הליד"}.
        </p>
        <Textarea
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          rows={5}
        />
        <DialogFooter className="gap-2">
          <Button type="button" variant="outline" onClick={copy}>
            <Copy className="h-4 w-4" />
            העתקת קישור
          </Button>
          <Button type="button" onClick={send} disabled={sending}>
            {sending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
            שלח בוואטסאפ
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
