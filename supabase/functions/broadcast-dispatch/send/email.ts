// An email recipient's send through send-resend-email, with the one-click
// unsubscribe headers.
import { buildEmailContent } from "../../_shared/broadcast/template/email-html.ts";
import { emailSendFields } from "../../_shared/broadcast/template/embed-images.ts";
import {
  renderTemplate,
  type TemplateVars,
} from "../../_shared/broadcast/template/template-vars.ts";
import { oneClickUnsubscribeUrl } from "../../_shared/broadcast/blacklist.ts";
import { publicApiUrl } from "../../_shared/public-api/url.ts";
import type { Broadcast, Recipient, SendOutcome } from "../types.ts";
import { invokeEdgeFn, outcome } from "./edge-call.ts";

/** Sends the rendered email; a recipient without an address fails. */
export async function sendEmail(
  b: Broadcast,
  r: Recipient,
  vars: TemplateVars,
  unsubUrl: string,
): Promise<SendOutcome> {
  if (!r.email) {
    return { ok: false, error: "missing_email" };
  }
  const { html, text } = buildEmailContent({
    bodyHtml: b.body_html,
    bodyText: b.body_text,
    htmlMode: b.html_mode,
    vars,
    footerHtml:
      `<hr style="margin-top:24px;border:none;border-top:1px solid #eee"/>` +
      `<p style="font-family:system-ui,Arial,sans-serif;font-size:12px;color:#999" dir="rtl">` +
      `אם אינך מעוניין/ת לקבל דיוורים, ניתן <a href="${unsubUrl}">להסיר את עצמך מהרשימה</a>.</p>`,
  });
  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const res = await invokeEdgeFn("send-resend-email", {
    to: r.email,
    subject: renderTemplate(b.subject || b.name, vars),
    ...(await emailSendFields(html, b.attachments, supabaseUrl)),
    text,
    fromEmail: b.from_email || undefined,
    fromName: b.from_name || undefined,
    replyTo: b.reply_to || undefined,
    headers: {
      "List-Unsubscribe": `<${oneClickUnsubscribeUrl(publicApiUrl(), r.id)}>`,
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    },
    tags: [{ name: "broadcast_id", value: b.id }],
  });
  return outcome(res, "id");
}
