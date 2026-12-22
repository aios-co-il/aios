// deno-lint-ignore-file no-explicit-any
/* eslint-disable @typescript-eslint/no-explicit-any -- Supabase Edge clients are dynamically imported. */
import { sendSignatureDocumentEmails } from "../_shared/signature/send-signing-emails.ts";
import type { SendSignatureRequest } from "./request-body.ts";

/** Each recipient's email outcome. */
export type EmailOutcome = { email: string; ok: boolean; error?: string };

/**
 * Emails the signing links, signed with the caller's profile name; a failed
 * send is reported per recipient, not thrown.
 */
export async function emailSigningLinks(
  supabase: any,
  serviceClient: any,
  opts: {
    userId: string;
    documentId: string;
    tenantId: string;
    body: SendSignatureRequest;
  },
): Promise<{ emails: Array<EmailOutcome>; sent: number }> {
  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name")
    .eq("id", opts.userId)
    .maybeSingle();
  const senderName: string | undefined = profile?.full_name || undefined;

  const { baseUrl, logoUrl, emailSubject, emailBody, emailColors } = opts.body;
  const emailResult = await sendSignatureDocumentEmails(serviceClient, {
    documentId: opts.documentId,
    tenantId: opts.tenantId,
    baseUrl,
    senderName,
    sendEmail: true,
    requireEmailSuccess: false,
    logoUrl,
    emailSubject,
    emailBody,
    emailColors,
    contact: opts.body.contactDetails,
  });
  return { emails: emailResult.results, sent: emailResult.sent };
}
