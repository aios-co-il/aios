import { toast } from "sonner";
import type { SigningLinkResult } from "@/lib/signatureSend";
import { buildWhatsAppSignUrl } from "@/lib/signatureShare";
import type { SendAction } from "./sendDialogTypes";

interface SendOutcome {
  action: SendAction;
  copied: boolean;
  emailSent: boolean | undefined;
  link: SigningLinkResult;
  phone: string;
  documentTitle: string;
  whatsappWindow: Window | null;
}

/** Tells the sender how the action went and opens WhatsApp when asked. */
export function announceSendResult({
  action,
  copied,
  emailSent,
  link,
  phone,
  documentTitle,
  whatsappWindow,
}: SendOutcome) {
  if (action === "copy") {
    if (copied) {
      toast.success("הקישור לחתימה הועתק");
    } else {
      toast.info("הקישור מוכן — לחץ על העתקה ליד הקישור למטה");
    }
  } else if (action === "email") {
    if (emailSent) {
      toast.success("נשלח לאימייל");
    } else {
      toast.warning("הכנה הצליחה — שליחת המייל נכשלה (אפשר להעתיק)");
    }
  } else if (action === "whatsapp") {
    const url = buildWhatsAppSignUrl({
      phone,
      signingUrl: link.url,
      recipientName: link.name,
      documentTitle,
    });
    if (url && whatsappWindow) {
      whatsappWindow.location.replace(url);
    } else {
      whatsappWindow?.close();
      toast.info("הקישור מוכן — לחץ על קישור הוואטסאפ למטה");
    }
  }
}
