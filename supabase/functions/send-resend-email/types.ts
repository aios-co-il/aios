/** Attachment as callers send it (camelCase or snake_case accepted). */
export interface AttachmentInput {
  filename: string;
  content?: string;
  path?: string;
  contentType?: string;
  content_type?: string;
  contentId?: string;
  content_id?: string;
}

/** Attachment as the Resend API expects it. */
export interface ResendAttachment {
  filename: string;
  content?: string;
  path?: string;
  content_type?: string;
  content_id?: string;
}

/** Email as the Resend API expects it. */
export interface ResendEmailPayload {
  from: string;
  to: Array<string>;
  subject: string;
  html?: string;
  text?: string;
  reply_to?: string;
  headers?: Record<string, string>;
  tags?: Array<{ name: string; value: string }>;
  attachments?: Array<ResendAttachment>;
}
