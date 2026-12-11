import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";

import {
  applyFieldRequiredFlags,
  buildFieldPrefillFromContact,
  firstSignaturePosition,
} from "./document-fields.ts";
import type { PrepareSigningOptions } from "./prepare-signing.ts";
import { insertSignatureRecipient } from "./recipients.ts";

/**
 * Applies the required-field flags to a non-template document and adds the
 * given signer when it has none.
 */
export async function prepareOwnDocument(
  supabase: SupabaseClient,
  doc: { id: string; document_fields: unknown },
  effectiveTenantId: string,
  opts: PrepareSigningOptions,
) {
  const { documentId, recipient, contactDetails, fieldRequired } = opts;
  const { data: existingRecipients, error: recError } = await supabase
    .from("signature_recipients")
    .select("id")
    .eq("document_id", documentId);
  if (recError) {
    throw recError;
  }

  if (fieldRequired) {
    await supabase
      .from("signature_documents")
      .update({
        document_fields: applyFieldRequiredFlags(
          doc.document_fields,
          fieldRequired,
        ),
      })
      .eq("id", documentId);
  }

  if (existingRecipients?.length) {
    return;
  }
  if (!recipient?.name?.trim() || !recipient?.email?.trim()) {
    throw new Error("אין חותמים במסמך — הזן שם ואימייל לחותם");
  }
  const fieldPrefill = buildFieldPrefillFromContact(
    doc.document_fields,
    {
      ...contactDetails,
      name: recipient.name,
      email: recipient.email,
      phone: contactDetails?.phone ?? recipient.phone,
    },
    0,
    opts.fieldMap,
  );
  await insertSignatureRecipient(supabase, {
    document_id: documentId,
    tenant_id: effectiveTenantId,
    name: recipient.name.trim(),
    email: recipient.email.trim(),
    sign_order: 1,
    signature_position: firstSignaturePosition(doc.document_fields) ?? null,
    role: "signer",
    field_values: fieldPrefill,
  });
}
