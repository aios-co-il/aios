/** Sends one shared summary over WhatsApp or email; false means a missing recipient stopped it. */
import { toast } from "sonner";
import { sendReportWhatsApp } from "@/components/report-sender/sendReportWhatsApp";
import type { ReportSenderChoicePick } from "@/components/report-sender/useReportSenderChoice";
import { buildSummaryEmailHtml } from "../summaryEmail";
import { blobToBase64, docxFileName, fetchSummaryDocx } from "./summaryDocx";
import { summaryEmailSubject, summaryWhatsAppText } from "./summaryMessage";
import { sendSummaryEmail } from "./sendSummaryEmail";

/** What both channels share: the meeting, the texts and the Word file. */
export type SummaryShare = {
  tenantId: string;
  recordingId: string;
  clientId: string | null;
  meetingName: string;
  meetingDate: string;
  header: string;
  messageText: string;
  summaryText: string;
  docxUrl: string | null;
};

/** Sends the text to the group (preferred) or phone, then the Word file if asked. */
export async function shareOnWhatsApp(
  share: SummaryShare,
  to: { groupId: string; phone: string; pick: ReportSenderChoicePick },
): Promise<boolean> {
  const hasGroup = !!to.groupId;
  if (!hasGroup && !to.phone) {
    toast.error("יש לבחור קבוצה או להזין מספר טלפון");
    return false;
  }
  const recipient = {
    groupId: hasGroup ? to.groupId : null,
    phoneNumber: hasGroup ? null : to.phone,
    clientId: share.clientId,
  };
  const base = { tenantId: share.tenantId, pick: to.pick };
  // Logged on the client card once, from report_deliveries.
  const ref = {
    sendKind: "meeting_summary",
    sendRef: share.recordingId,
  } as const;
  await sendReportWhatsApp({
    ...base,
    text: summaryWhatsAppText(
      share.header,
      share.messageText,
      share.summaryText,
    ),
    ...recipient,
    ...ref,
  });
  // Optional: the DOCX as an attached document
  if (share.docxUrl) {
    try {
      const file = await fetchSummaryDocx(share.docxUrl);
      await sendReportWhatsApp({
        ...base,
        file,
        fileName: docxFileName(share.meetingName),
        fileType: "document",
        ...recipient,
        ...ref,
      });
    } catch (docxErr) {
      console.error("DOCX attach failed:", docxErr);
    }
  }
  toast.success("הסיכום נשלח בוואטסאפ בהצלחה");
  return true;
}

/** Emails the summary, with the Word file attached if asked and it downloads. */
export async function shareByEmail(
  share: SummaryShare,
  to: { address: string; accessToken: string; gmailFrom: string | null },
): Promise<boolean> {
  if (!to.address) {
    toast.error("יש להזין כתובת אימייל");
    return false;
  }
  const html = buildSummaryEmailHtml({
    meetingName: share.meetingName,
    meetingDate: share.meetingDate,
    messageText: share.messageText,
    summaryMd: share.summaryText,
  });
  let attachments: Array<{ filename: string; base64: string }> = [];
  if (share.docxUrl) {
    try {
      const docxBlob = await fetchSummaryDocx(share.docxUrl);
      attachments = [
        {
          filename: docxFileName(share.meetingName),
          base64: await blobToBase64(docxBlob),
        },
      ];
    } catch (docxErr) {
      console.error("DOCX fetch for email failed:", docxErr);
    }
  }
  await sendSummaryEmail({
    accessToken: to.accessToken,
    to: to.address,
    subject: summaryEmailSubject(share.meetingName, share.meetingDate),
    html,
    attachments,
    gmailFrom: to.gmailFrom,
  });
  return true;
}
