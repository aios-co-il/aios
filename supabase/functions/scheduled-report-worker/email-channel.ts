// The email half of a scheduled report: the report link goes out through
// Resend to the schedule's recipients, else the client's email.
/* eslint-disable @typescript-eslint/no-explicit-any */

/** The text with HTML's special characters escaped. */
function htmlEscape(value: string): string {
  return value.replace(
    /[&<>"']/g,
    (char) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;",
      })[char] || char,
  );
}

/** Sends the report email; throws with the reason when it cannot. */
async function sendEmail(
  schedule: any,
  clientName: string,
  shareUrl: string,
): Promise<void> {
  const recipients: Array<string> =
    schedule.email_recipients?.length > 0
      ? schedule.email_recipients
      : schedule.clients?.email
        ? [schedule.clients.email]
        : [];
  if (recipients.length === 0) {
    throw new Error("No email recipients");
  }
  const resendKey = Deno.env.get("RESEND_API_KEY") || "";
  if (!resendKey) {
    throw new Error("RESEND_API_KEY is missing");
  }
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${resendKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: `${Deno.env.get("RESEND_FROM_NAME") || "AIOS"} <${Deno.env.get("RESEND_FROM_EMAIL") || "noreply@aios.co.il"}>`,
      to: recipients,
      subject: schedule.email_subject || `דוח ${clientName}`,
      html: `<div dir="rtl" style="font-family:Arial,sans-serif"><p>${htmlEscape(schedule.message || `הדוח החדש של ${clientName} מוכן לצפייה`)}</p><p><a href="${shareUrl}">לצפייה בדוח המלא</a></p></div>`,
    }),
  });
  if (!response.ok) {
    throw new Error(await response.text());
  }
}

/** The email channel's outcome for the schedule. */
export async function sendScheduledEmail(
  schedule: any,
  clientName: string,
  shareUrl: string,
): Promise<{ ok: boolean; error?: string }> {
  try {
    await sendEmail(schedule, clientName, shareUrl);
    return { ok: true };
  } catch (channelError) {
    return {
      ok: false,
      error:
        channelError instanceof Error
          ? channelError.message
          : String(channelError),
    };
  }
}
