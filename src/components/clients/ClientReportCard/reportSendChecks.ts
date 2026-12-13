import { toast } from "sonner";
import type { ReportDestination } from "./deliverReport";
import type { ReportSendCopy } from "./reportSendKinds";
import { errorMessage } from "./reportSendToasts";
import type { ReportSendForm } from "./useReportSendForm";

/** Why the form cannot send yet, checked before anything is photographed or sent. */
export function formProblem(
  form: ReportSendForm,
  shareUrl: string | null,
): string | null {
  if (form.contactsFailed) {
    return "טעינת פרטי הלקוח נכשלה";
  }
  if (!form.ready) {
    return "פרטי הלקוח עדיין נטענים";
  }
  if (!form.sendWhatsApp && !form.sendEmail) {
    return "יש לבחור לפחות אמצעי שליחה אחד";
  }
  if (form.sendWhatsApp && !form.hasGroup && !form.phone) {
    return "יש לבחור קבוצת וואטסאפ או להזין מספר טלפון";
  }
  if (form.sendEmail && form.emailRecipients.length === 0) {
    return "יש לבחור לפחות נמען אימייל אחד";
  }
  if (!shareUrl) {
    return "אין קישור שיתוף פעיל: יש ללחוץ על 'צור קישור' לפני השליחה";
  }
  return null;
}

/** The destination exactly as the form shows it when send is pressed. */
export function shownDestination(
  form: ReportSendForm,
  copy: ReportSendCopy,
  clientName: string | null,
): ReportDestination {
  return {
    whatsApp: form.sendWhatsApp
      ? {
          pick: form.waSender.pick,
          groupId: form.hasGroup ? form.groupId : null,
          phone: form.hasGroup ? null : form.phone,
        }
      : null,
    email: form.sendEmail
      ? {
          recipients: [...form.emailRecipients],
          subject: form.subject || copy.defaultSubject(clientName),
          sender: form.emailSender,
        }
      : null,
    message: form.message,
  };
}

/** The summary image, or null after telling why it could not be taken. */
export async function captureOrNull(capture: () => Promise<Blob>) {
  try {
    return await capture();
  } catch (error) {
    console.error("Report summary capture failed:", error);
    toast.error(`שגיאה בצילום: ${errorMessage(error)}`);
    return null;
  }
}
