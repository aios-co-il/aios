import { markdownToEmailHtml } from "./summaryFormat";

interface SummaryEmailInput {
  meetingName: string;
  meetingDate: string;
  messageText: string;
  summaryMd: string;
}

/** The RTL HTML email that carries a meeting summary. */
export function buildSummaryEmailHtml({
  meetingName,
  meetingDate,
  messageText,
  summaryMd,
}: SummaryEmailInput): string {
  const messageSection = messageText.trim()
    ? `<p style="color:#1e293b;font-size:15px;line-height:1.6;margin:0 0 16px;">${messageText.trim().replace(/\n/g, "<br/>")}</p>`
    : "";
  return `<!DOCTYPE html>
<html dir="rtl" lang="he">
<head><meta charset="UTF-8"/></head>
<body style="margin:0;padding:0;background:#f1f5f9;font-family:'Segoe UI',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9;padding:32px 0;">
    <tr><td align="center">
      <table width="640" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.08);">
        <tr><td style="background:linear-gradient(135deg,#2563eb 0%,#1e40af 100%);padding:24px 32px;">
          <h1 style="margin:0;color:#fff;font-size:20px;font-weight:700;">סיכום פגישה</h1>
          <p style="margin:4px 0 0;color:rgba(255,255,255,0.85);font-size:14px;">${meetingName}${meetingDate ? ` · ${meetingDate}` : ""}</p>
        </td></tr>
        <tr><td style="padding:28px 32px;" dir="rtl">
          ${messageSection}
          ${markdownToEmailHtml(summaryMd)}
        </td></tr>
        <tr><td style="padding:16px 32px;background:#f8fafc;border-top:1px solid #e2e8f0;">
          <p style="margin:0;color:#94a3b8;font-size:12px;">נשלח באמצעות AIOS</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}
