// The message a template step queued to a contact, as readable text, for a
// later step that reports it ({{sent_messages}} in the email step).
import { htmlToText, sanitizeEmailHtml } from "../template/email-html.ts";
import type { TemplateContent } from "../template/template-content.ts";
import {
  renderTemplate,
  type TemplateVars,
} from "../template/template-vars.ts";

export type SentMessage = {
  channel: TemplateContent["channel"];
  /** Emails only. */
  subject: string | null;
  text: string;
};

const CHANNEL_LABELS: Record<SentMessage["channel"], string> = {
  whatsapp: "וואטסאפ",
  email: "מייל",
};

/**
 * Every message in full under its channel's name. The contact's unsubscribe
 * link is not part of it, so a reader of the report can't remove the contact.
 */
export function describeSentMessages(messages: Array<SentMessage>): string {
  if (messages.length === 0) {
    return "לא נשלחה הודעה";
  }
  return messages
    .map((message) =>
      [
        `${CHANNEL_LABELS[message.channel]}:`,
        ...(message.subject ? [`נושא: ${message.subject}`] : []),
        message.text || "(הודעה ללא טקסט)",
      ].join("\n"),
    )
    .join("\n\n");
}

/** The template's content with the contact's fields filled in. */
export function sentMessage(
  content: TemplateContent,
  vars: TemplateVars,
): SentMessage {
  const text = renderTemplate(content.bodyText, vars).trim();
  if (content.channel === "whatsapp") {
    return { channel: "whatsapp", subject: null, text };
  }
  return {
    channel: "email",
    subject: renderTemplate(content.subject, vars).trim() || null,
    text: text || htmlBodyText(content.bodyHtml, vars),
  };
}

/** An HTML-only email as text, without the head and styles of a full page. */
function htmlBodyText(html: string | null, vars: TemplateVars): string {
  const body = sanitizeEmailHtml(html).replace(
    /<head\b[^>]*>[\s\S]*?<\/head\s*>/gi,
    "",
  );
  return htmlToText(renderTemplate(body, vars, { html: true }));
}
