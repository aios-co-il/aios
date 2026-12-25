import {
  filterAttachmentInputs,
  mapAttachmentsForResend,
} from "../attachments/filter-attachments.ts";
import { DEFAULT_FROM_EMAIL, DEFAULT_FROM_NAME } from "../config.ts";
import type { ResendEmailPayload } from "../types.ts";

/** One send body → Resend API payload. */
export function buildResendPayload(body: {
  to: unknown;
  subject: unknown;
  html?: unknown;
  text?: unknown;
  fromEmail?: unknown;
  fromName?: unknown;
  replyTo?: unknown;
  headers?: unknown;
  tags?: unknown;
  attachments?: unknown;
}): ResendEmailPayload {
  const from = `${body.fromName || DEFAULT_FROM_NAME} <${body.fromEmail || DEFAULT_FROM_EMAIL}>`;
  const payload: ResendEmailPayload = {
    from,
    to: Array.isArray(body.to)
      ? (body.to as Array<string>)
      : [body.to as string],
    subject: body.subject as string,
  };
  if (body.html) {
    payload.html = body.html as string;
  }
  if (body.text) {
    payload.text = body.text as string;
  }
  if (body.replyTo) {
    payload.reply_to = body.replyTo as string;
  }
  if (body.headers && typeof body.headers === "object") {
    payload.headers = body.headers as Record<string, string>;
  }
  if (Array.isArray(body.tags)) {
    payload.tags = body.tags as Array<{ name: string; value: string }>;
  }
  const allowedAttachments = filterAttachmentInputs(
    body.attachments,
    Deno.env.get("SUPABASE_URL") ?? "",
  );
  if (allowedAttachments.length > 0) {
    payload.attachments = mapAttachmentsForResend(allowedAttachments);
  }
  return payload;
}
