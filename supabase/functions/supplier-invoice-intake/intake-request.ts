import { decodeBase64 } from "jsr:@std/encoding@1/base64";
import { encodeBase64Url } from "jsr:@std/encoding@1/base64url";
import { z } from "npm:zod@3.25.76";
import { gmailIdSchema } from "../_shared/gmail-invoices/gmail-attachments.ts";
import type { GmailMessage, GmailPart } from "./gmail-messages.ts";

/** Files one message may carry, and the largest file kept (decoded). */
const MAX_FILES_PER_MESSAGE = 10;
const MAX_FILE_BYTES = 10 * 1024 * 1024;

/** Messages one call may send. */
const MAX_MESSAGES_PER_CALL = 10;

const MAX_BODY_TEXT_CHARS = 50_000;

const fileSchema = z.object({
  part_id: gmailIdSchema,
  filename: z.string().trim().min(1).max(255),
  mime_type: z.string().trim().max(100).default("application/octet-stream"),
  data_base64: z.string().min(1),
});

const messageSchema = z.object({
  message_id: gmailIdSchema,
  subject: z.string().max(1000).default(""),
  from: z.string().max(500).default(""),
  date: z.string().max(100).default(""),
  body_text: z.string().max(MAX_BODY_TEXT_CHARS).default(""),
  files: z.array(fileSchema).max(MAX_FILES_PER_MESSAGE).default([]),
});

/** What the daily Claude task sends: messages read from the Gmail label, with their files. */
export const intakeRequestSchema = z.object({
  messages: z.array(messageSchema).min(1).max(MAX_MESSAGES_PER_CALL),
});

export type IntakeMessage = z.infer<typeof messageSchema>;

/** A sent message in Gmail's shape, and its files' bytes by part id. */
export type BuiltMessage = {
  message: GmailMessage;
  files: Map<string, Uint8Array>;
};

/**
 * The message as the import pipeline reads Gmail messages: headers, a text
 * body and one attachment part per file, whose attachment id is its part id.
 * A file that is not base64 or is too large is left out and logged.
 */
export function buildMessage(input: IntakeMessage): BuiltMessage {
  const files = new Map<string, Uint8Array>();
  const parts: Array<GmailPart> = [];
  if (input.body_text) {
    parts.push({
      partId: "text",
      mimeType: "text/plain",
      filename: "",
      body: {
        data: encodeBase64Url(new TextEncoder().encode(input.body_text)),
      },
    });
  }
  for (const file of input.files) {
    const bytes = decodeFile(file.data_base64);
    if (!bytes || bytes.length > MAX_FILE_BYTES) {
      console.warn(
        "[supplier-invoice-intake] file skipped:",
        input.message_id,
        file.part_id,
      );
      continue;
    }
    files.set(file.part_id, bytes);
    parts.push({
      partId: file.part_id,
      mimeType: file.mime_type,
      filename: file.filename,
      body: { attachmentId: file.part_id },
    });
  }

  return {
    message: {
      id: input.message_id,
      payload: {
        partId: "",
        mimeType: "multipart/mixed",
        headers: [
          { name: "From", value: input.from },
          { name: "Subject", value: input.subject },
          { name: "Date", value: input.date },
        ],
        parts,
      },
    },
    files,
  };
}

/** The bytes of standard or URL-safe base64, or null when it is neither. */
function decodeFile(data: string): Uint8Array | null {
  try {
    return decodeBase64(
      data.replace(/-/g, "+").replace(/_/g, "/").replace(/\s/g, ""),
    );
  } catch {
    return null;
  }
}
