import {
  embedStorageImages,
  imageBudgetBesideFiles,
} from "../broadcast/template/embed-images.ts";
import { base64ByteLength } from "../broadcast/template/image-loader.ts";
import {
  buildSigningEmailHtml,
  type SigningEmailHtmlOptions,
} from "./email-html.ts";

export const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY") ?? "";
const DEFAULT_FROM_EMAIL =
  Deno.env.get("RESEND_FROM_EMAIL") ?? "noreply@aios.co.il";
const DEFAULT_FROM_NAME = Deno.env.get("RESEND_FROM_NAME") ?? "AIOS";
const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";

/** A file sent with a signing email, as the Resend API expects it. */
export type SigningEmailAttachment = {
  filename: string;
  content: string;
  content_type?: string;
  content_id?: string;
};

/** Sends one signature email from the AIOS sender through Resend. */
export async function sendSignatureEmail(input: {
  to: string;
  subject: string;
  html: SigningEmailHtmlOptions;
  files?: Array<SigningEmailAttachment>;
}): Promise<Response> {
  return await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: `${DEFAULT_FROM_NAME} <${DEFAULT_FROM_EMAIL}>`,
      to: [input.to],
      subject: input.subject,
      ...(await signingEmailFields(input.html, input.files)),
    }),
  });
}

/**
 * The `html` and `attachments` fields of a signing email. The logo is embedded
 * when it is in our storage, so Outlook shows it without asking the reader.
 */
async function signingEmailFields(
  opts: SigningEmailHtmlOptions,
  files: Array<SigningEmailAttachment> = [],
): Promise<{ html: string; attachments?: Array<SigningEmailAttachment> }> {
  // The signed PDF has no size cap, so the logo is embedded only in the room
  // the files leave.
  const fileBytes = files.reduce((n, f) => n + base64ByteLength(f.content), 0);
  const inlined = await embedStorageImages(
    buildSigningEmailHtml(opts),
    SUPABASE_URL,
    undefined,
    imageBudgetBesideFiles(fileBytes),
  );
  const attachments = [...files, ...inlined.attachments];
  return attachments.length > 0
    ? { html: inlined.html, attachments }
    : { html: inlined.html };
}
