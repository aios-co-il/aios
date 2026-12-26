import { attachmentUrlPrefix } from "../../_shared/broadcast/template/email-attachments.ts";
import type { AttachmentInput, ResendAttachment } from "../types.ts";

/** Callers' attachments, dropping paths Resend must not fetch. */
export function filterAttachmentInputs(
  attachments: unknown,
  supabaseUrl: string,
): Array<AttachmentInput> {
  const allowedPrefix = attachmentUrlPrefix(supabaseUrl);
  return (Array.isArray(attachments) ? attachments : []).filter(
    (a: AttachmentInput) => {
      if (!a.path || a.content || a.path.startsWith(allowedPrefix)) {
        return true;
      }
      console.warn(`send-resend-email: dropped attachment path ${a.path}`);
      return false;
    },
  );
}

/** Resend attachment list from validated inputs. */
export function mapAttachmentsForResend(
  allowedAttachments: Array<AttachmentInput>,
): Array<ResendAttachment> {
  return allowedAttachments.map((a: AttachmentInput): ResendAttachment => {
    const att: ResendAttachment = { filename: a.filename };
    if (a.path && !a.content) {
      att.path = a.path;
    } else {
      att.content = a.content;
      att.content_type =
        a.contentType || a.content_type || "application/octet-stream";
    }
    if (a.content_id || a.contentId) {
      att.content_id = a.content_id || a.contentId;
    }
    return att;
  });
}
