const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY") ?? "";
const DEFAULT_FROM_EMAIL =
  Deno.env.get("RESEND_FROM_EMAIL") ?? "noreply@aios.co.il";
const DEFAULT_FROM_NAME = Deno.env.get("RESEND_FROM_NAME") ?? "AIOS";

/** Sends the standard AIOS Hebrew owner/member invite message through Resend. */
export async function sendInvitationEmailViaResend(
  to: string,
  actionLink: string,
  orgName: string,
  fullName?: string | null,
): Promise<void> {
  if (!RESEND_API_KEY) {
    throw new Error("RESEND_API_KEY is not configured");
  }

  const greeting = fullName ? `שלום ${fullName},` : "שלום,";
  const html = `
    <div dir="rtl" style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px;">
      <h1 style="color: #111; font-size: 22px;">הוזמנת להצטרף ל${orgName}</h1>
      <p style="font-size: 16px; color: #444; line-height: 1.6;">${greeting}</p>
      <p style="font-size: 16px; color: #444; line-height: 1.6;">
        הוזמנת להצטרף למערכת AIOS בארגון <strong>${orgName}</strong>.
        לחץ על הכפתור להתחברות ויצירת חשבון:
      </p>
      <p style="margin: 28px 0;">
        <a href="${actionLink}"
           style="background-color: #2563eb; color: #fff; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold; display: inline-block;">
          הצטרף ל-AIOS
        </a>
      </p>
      <p style="font-size: 13px; color: #888;">
        אם הכפתור לא עובד, העתק את הקישור לדפדפן:<br/>
        <a href="${actionLink}" style="color: #2563eb;">${actionLink}</a>
      </p>
    </div>
  `;

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: `${DEFAULT_FROM_NAME} <${DEFAULT_FROM_EMAIL}>`,
      to: [to],
      subject: `הזמנה להצטרף ל${orgName} — AIOS`,
      html,
    }),
  });

  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    console.error("Resend error:", json);
    throw new Error("Failed to send invitation email via Resend");
  }
}
