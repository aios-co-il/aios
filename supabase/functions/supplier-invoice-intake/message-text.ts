import { toStandardBase64 } from "../_shared/gmail-invoices/gmail-attachments.ts";
import type { GmailMessage, GmailPart } from "./gmail-messages.ts";

/** The message body as plain text: its text/plain part, else its HTML without tags. */
export function messageText(message: GmailMessage): string {
  const plain = findBody(message.payload, "text/plain");
  if (plain) {
    return plain;
  }
  const html = findBody(message.payload, "text/html");

  return html ? htmlToText(html) : "";
}

/** The https links in the text, without duplicates, at most `limit`. */
export function messageLinks(text: string, limit: number): Array<string> {
  const links = text.match(/https:\/\/[^\s<>"')\]]+/g) ?? [];

  return [...new Set(links)].slice(0, limit);
}

/** The decoded body of the first part of this type that is not an attachment. */
function findBody(part: GmailPart, mimeType: string): string | null {
  if (part.mimeType === mimeType && !part.filename && part.body?.data) {
    return decodeBase64Url(part.body.data);
  }
  for (const child of part.parts ?? []) {
    const found = findBody(child, mimeType);
    if (found) {
      return found;
    }
  }

  return null;
}

/** Gmail's URL-safe base64 as UTF-8 text. */
function decodeBase64Url(data: string): string {
  const bytes = Uint8Array.from(atob(toStandardBase64(data)), (character) =>
    character.charCodeAt(0),
  );

  return new TextDecoder().decode(bytes);
}

/** Visible text of an HTML body: no styles, scripts or tags, links kept as their address. */
function htmlToText(html: string): string {
  return html
    .replace(/<(style|script|head)[^>]*>[\s\S]*?<\/\1>/gi, " ")
    .replace(/<a\s[^>]*href="(https:[^"]+)"[^>]*>/gi, " $1 ")
    .replace(/<br\s*\/?>|<\/(p|div|tr|li|h\d)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n+/g, "\n")
    .trim();
}
