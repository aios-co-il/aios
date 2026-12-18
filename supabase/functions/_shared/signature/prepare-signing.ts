import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";

import { cloneSignatureFromTemplate } from "./clone-template.ts";
import type { SignatureContact } from "./contact.ts";
import { appLinkOrigin } from "../google-oauth/app-origin.ts";
import { prepareOwnDocument } from "./own-document.ts";
import { sendSignatureDocumentEmails } from "./send-signing-emails.ts";
import { SIGNABLE_STATUSES } from "./signable-document.ts";

export interface SignatureSigningLink {
  name: string;
  email: string;
  url: string;
  phone?: string;
}

type Recipient = { name: string; email: string; phone?: string };

export type PrepareSigningOptions = {
  documentId: string;
  tenantId: string;
  createdBy: string;
  baseUrl?: string;
  recipient?: Recipient;
  leadId?: string;
  clientId?: string;
  contactDetails?: SignatureContact;
  fieldMap?: Record<string, string> | null;
  fieldRequired?: Record<string, boolean> | null;
};

/**
 * Makes a document ready to sign and returns each signer's link without
 * emailing it. A template is cloned for the given signer; a document without
 * signers gets the given one.
 */
export async function prepareSignatureDocumentForSigning(
  supabase: SupabaseClient,
  opts: PrepareSigningOptions,
): Promise<{ documentId: string; signingLinks: Array<SignatureSigningLink> }> {
  const { documentId, tenantId, baseUrl, recipient, contactDetails } = opts;

  const { data: doc, error: docError } = await supabase
    .from("signature_documents")
    .select("*")
    .eq("id", documentId)
    .eq("tenant_id", tenantId)
    .maybeSingle();
  if (docError || !doc) {
    throw new Error("מסמך לא נמצא");
  }
  if (!SIGNABLE_STATUSES.includes(doc.status)) {
    throw new Error("document_not_signable");
  }
  const effectiveTenantId = doc.tenant_id as string;

  let targetDocId = documentId;
  if (doc.is_template) {
    if (!recipient?.name?.trim() || !recipient?.email?.trim()) {
      throw new Error("יש להזין שם ואימייל לחותם");
    }
    targetDocId = await cloneSignatureFromTemplate(supabase, {
      templateDocumentId: documentId,
      tenantId: effectiveTenantId,
      createdBy: opts.createdBy,
      recipientName: recipient.name.trim(),
      recipientEmail: recipient.email.trim(),
      leadId: opts.leadId,
      clientId: opts.clientId,
      contactDetails: contactDetails ?? { phone: recipient.phone },
      fieldMap: opts.fieldMap,
      fieldRequired: opts.fieldRequired,
    });
  } else {
    await prepareOwnDocument(supabase, doc, effectiveTenantId, opts);
  }

  await sendSignatureDocumentEmails(supabase, {
    documentId: targetDocId,
    tenantId: effectiveTenantId,
    baseUrl,
    sendEmail: false,
    requireEmailSuccess: false,
  });

  const { data: recipients, error: fetchError } = await supabase
    .from("signature_recipients")
    .select("name, email, sign_token")
    .eq("document_id", targetDocId)
    .order("sign_order");
  if (fetchError) {
    throw fetchError;
  }
  if (!recipients?.length) {
    throw new Error("אין חותמים במסמך");
  }

  const origin = appLinkOrigin(baseUrl);
  const phone = recipient?.phone ?? contactDetails?.phone;

  return {
    documentId: targetDocId,
    signingLinks: recipients.map((r) => ({
      name: r.name,
      email: r.email,
      url: `${origin}/sign/${r.sign_token}`,
      phone,
    })),
  };
}
