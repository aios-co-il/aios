import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";

import {
  signatureRequestBody,
  signatureRequestSubject,
  type SignatureEmailColors,
} from "../signature-email-template.ts";
import type { SignatureContact } from "./contact.ts";
import { appLinkOrigin } from "../google-oauth/app-origin.ts";
import {
  loadSignatureEmailSettings,
  resolveSignatureEmailLogo,
} from "./email-settings.ts";
import { RESEND_API_KEY, sendSignatureEmail } from "./resend.ts";
import { loadSignableDocument } from "./signable-document.ts";

export type SendSignatureEmailsOptions = {
  documentId: string;
  tenantId: string;
  baseUrl?: string;
  senderName?: string;
  sendEmail?: boolean;
  requireEmailSuccess?: boolean;
  /** undefined uses the saved signature logo, then the tenant brand logo. null or "" sends no logo. */
  logoUrl?: string | null;
  emailSubject?: string | null;
  emailBody?: string | null;
  emailColors?: Partial<SignatureEmailColors> | null;
  contact?: Omit<SignatureContact, "name">;
};

type SendResult = { email: string; ok: boolean; error?: string };

/**
 * Marks a draft pending, logs a "sent" event per signer and, unless
 * `sendEmail` is false, emails each signer their signing link. Throws when
 * every email failed and `requireEmailSuccess` holds.
 */
export async function sendSignatureDocumentEmails(
  supabase: SupabaseClient,
  opts: SendSignatureEmailsOptions,
): Promise<{ sent: number; results: Array<SendResult> }> {
  const {
    documentId,
    tenantId,
    senderName,
    sendEmail = true,
    requireEmailSuccess = true,
    contact,
  } = opts;
  const { doc, recipients } = await loadSignableDocument(
    supabase,
    documentId,
    tenantId,
  );

  const origin = appLinkOrigin(opts.baseUrl);
  const emailLogoUrl = await resolveSignatureEmailLogo(
    supabase,
    tenantId,
    opts.logoUrl,
  );
  const emailSettings = await loadSignatureEmailSettings(supabase, tenantId);
  const results: Array<SendResult> = [];

  for (const recipient of recipients) {
    const signingUrl = `${origin}/sign/${recipient.sign_token}`;

    await supabase.rpc("log_signature_event", {
      _document_id: documentId,
      _recipient_id: recipient.id,
      _event_type: "sent",
      _ip: null,
      _metadata: {
        email: recipient.email,
        channel: sendEmail ? "email" : "link",
      },
    });

    if (!sendEmail) {
      results.push({ email: recipient.email, ok: false, error: "skipped" });
      continue;
    }

    if (!RESEND_API_KEY) {
      results.push({
        email: recipient.email,
        ok: false,
        error: "resend_not_configured",
      });
      continue;
    }

    const vars = {
      name: recipient.name,
      title: doc.title,
      sender: senderName,
      first_name: contact?.firstName,
      last_name: contact?.lastName,
      company: contact?.companyName,
      phone: contact?.phone,
      email: contact?.email || recipient.email,
      address: contact?.address,
      id_number: contact?.idNumber,
    };
    const res = await sendSignatureEmail({
      to: recipient.email,
      subject: signatureRequestSubject(emailSettings, vars, opts.emailSubject),
      html: {
        recipientName: recipient.name,
        documentTitle: doc.title,
        signingUrl,
        senderName,
        logoUrl: emailLogoUrl,
        colors: opts.emailColors ?? emailSettings,
        bodyText: signatureRequestBody(emailSettings, vars, opts.emailBody),
      },
    });

    const json = await res.json().catch(() => ({}));
    results.push({
      email: recipient.email,
      ok: res.ok,
      error: res.ok ? undefined : JSON.stringify(json),
    });
  }

  const sent = results.filter((r) => r.ok).length;
  if (sendEmail && requireEmailSuccess && sent === 0 && results.length > 0) {
    throw new Error(`שליחת מייל חתימה נכשלה: ${results[0].error || "unknown"}`);
  }

  return { sent, results };
}
