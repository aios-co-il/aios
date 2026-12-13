// The signing emails of a document cloned from a template, sent in the
// caller's name; a failed email is reported, not thrown.
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import { sendSignatureDocumentEmails } from "../_shared/signature/send-signing-emails.ts";
import type { SendSignatureFromTemplateBody } from "./request-body.ts";

export type EmailResults = {
  emails: Array<{ email: string; ok: boolean; error?: string }>;
  sent: number;
};

/** Sends the signing emails, with the sender's name read through the caller's client. */
export async function emailTemplateDocument(
  supabase: SupabaseClient,
  serviceClient: SupabaseClient,
  opts: { userId: string; documentId: string; tenantId: string },
  body: SendSignatureFromTemplateBody,
): Promise<EmailResults> {
  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name")
    .eq("id", opts.userId)
    .maybeSingle();
  const senderName: string | undefined = profile?.full_name || undefined;

  const emailResult = await sendSignatureDocumentEmails(serviceClient, {
    documentId: opts.documentId,
    tenantId: opts.tenantId,
    baseUrl: body.baseUrl,
    senderName,
    sendEmail: true,
    requireEmailSuccess: false,
    logoUrl: body.logoUrl,
    emailSubject: body.emailSubject,
    emailBody: body.emailBody,
    emailColors: body.emailColors,
    contact: body.contactDetails,
  });
  return { emails: emailResult.results, sent: emailResult.sent };
}
