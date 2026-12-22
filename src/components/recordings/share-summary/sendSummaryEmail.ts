/** Sends the summary email from the user's Gmail or from AIOS (Resend). */
import { toast } from "sonner";
import { DOCX_MIME } from "./summaryDocx";

export type SummaryEmail = {
  accessToken: string;
  to: string;
  subject: string;
  html: string;
  attachments: Array<{ filename: string; base64: string }>;
  /** The connected Gmail address to send from, or null to send from AIOS. */
  gmailFrom: string | null;
};

/** Posts to an edge function and throws its error (or `fallback`) when it fails. */
async function postFunction(
  name: string,
  accessToken: string,
  body: Record<string, unknown>,
  fallback: string,
): Promise<void> {
  const response = await fetch(
    `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/${name}`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    },
  );
  const result = await response.json();
  if (!response.ok) {
    throw new Error(result.error || fallback);
  }
}

/** Sends the email and toasts where it went from. */
export async function sendSummaryEmail(email: SummaryEmail): Promise<void> {
  const { accessToken, to, subject, html, attachments } = email;
  if (email.gmailFrom) {
    await postFunction(
      "gmail-api",
      accessToken,
      {
        action: "send",
        to,
        subject,
        body: html,
        attachments: attachments.map((a) => ({
          filename: a.filename,
          mimeType: DOCX_MIME,
          data: a.base64,
        })),
      },
      "שגיאה בשליחה ב-Gmail",
    );
    toast.success(`הסיכום נשלח מ-${email.gmailFrom}`);
    return;
  }
  await postFunction(
    "send-resend-email",
    accessToken,
    {
      to,
      subject,
      html,
      attachments: attachments.map((a) => ({
        filename: a.filename,
        content: a.base64,
        contentType: DOCX_MIME,
      })),
    },
    "שגיאה בשליחת אימייל",
  );
  toast.success("הסיכום נשלח באימייל בהצלחה");
}
