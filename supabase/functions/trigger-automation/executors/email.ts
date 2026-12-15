import { replaceTemplateVariables } from "../template-variables.ts";
import { resolveAutomationEmailFrom } from "../email/from-address.ts";
import { resolveEmailRecipients, textToHtml } from "../email/recipients.ts";

// Execute email action via Resend
export async function executeEmail(
  supabase: any,
  config: any,
  data: any,
  tenantId: string,
) {
  const recipients = Array.isArray(config?.email_recipients)
    ? config.email_recipients
    : [];
  const emails = await resolveEmailRecipients(
    supabase,
    recipients,
    data,
    tenantId,
  );
  if (emails.length === 0) {
    throw new Error("לא נמצאו כתובות אימייל לשליחה");
  }

  const subject = replaceTemplateVariables(
    config?.subject_template || "",
    data,
  ).trim();
  const body = replaceTemplateVariables(
    config?.body_template || config?.message_template || "",
    data,
  ).trim();
  if (!subject) {
    throw new Error("נושא האימייל חסר");
  }
  if (!body) {
    throw new Error("גוף האימייל חסר");
  }

  const { fromEmail, fromName } = await resolveAutomationEmailFrom(
    supabase,
    config,
    tenantId,
  );
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceKey) {
    throw new Error("Supabase env vars missing");
  }

  const html = `<div dir="rtl" style="font-family:system-ui,Arial,sans-serif">${textToHtml(body)}</div>`;
  const results: Array<{ to: string; id?: string }> = [];

  for (const to of emails) {
    const res = await fetch(`${supabaseUrl}/functions/v1/send-resend-email`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${serviceKey}`,
      },
      body: JSON.stringify({
        to,
        subject,
        html,
        text: body,
        fromEmail,
        fromName: fromName || undefined,
        replyTo: config?.reply_to || undefined,
        tags: [{ name: "automation_email", value: tenantId }],
      }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(`שגיאה בשליחת אימייל ל-${to}: ${JSON.stringify(json)}`);
    }
    results.push({ to, id: json?.id });
  }

  return { success: true, sent: results.length, results, from: fromEmail };
}
