import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";

import type { SignatureContact } from "./contact.ts";
import {
  insertClonedDocument,
  resolveBusinessStamp,
} from "./cloned-document.ts";
import {
  applyFieldRequiredFlags,
  buildFieldPrefillFromContact,
  firstSignaturePosition,
} from "./document-fields.ts";
import { insertSignatureRecipient } from "./recipients.ts";

export type CloneTemplateOptions = {
  templateDocumentId: string;
  tenantId: string;
  createdBy: string;
  recipientName: string;
  recipientEmail: string;
  documentTitle?: string;
  leadId?: string;
  clientId?: string;
  contactDetails?: SignatureContact;
  fieldMap?: Record<string, string> | null;
  fieldRequired?: Record<string, boolean> | null;
};

/**
 * Creates a draft document for one signer from a template or saved draft of
 * the tenant, with its fields prefilled from the contact. Returns its id.
 */
export async function cloneSignatureFromTemplate(
  supabase: SupabaseClient,
  opts: CloneTemplateOptions,
): Promise<string> {
  const {
    templateDocumentId,
    tenantId,
    recipientName,
    recipientEmail,
    contactDetails,
  } = opts;

  const { data: source, error: sourceError } = await supabase
    .from("signature_documents")
    .select("*")
    .eq("id", templateDocumentId)
    .eq("tenant_id", tenantId)
    .maybeSingle();
  if (sourceError || !source) {
    throw new Error("מסמך לא נמצא");
  }
  const effectiveTenantId = (source.tenant_id as string) || tenantId;

  const isReusable = source.is_template === true || source.status === "draft";
  if (!isReusable) {
    throw new Error("ניתן לשלוח רק מתבנית או מסמך שמור (טיוטה)");
  }
  if (!source.file_url && !source.content) {
    throw new Error("למסמך אין קובץ או תוכן לשליחה");
  }

  const template = source;
  const documentFields = applyFieldRequiredFlags(
    template.document_fields,
    opts.fieldRequired,
  );
  if (opts.fieldRequired && template.is_template === true) {
    await supabase
      .from("signature_documents")
      .update({ document_fields: documentFields })
      .eq("id", templateDocumentId)
      .eq("tenant_id", effectiveTenantId);
  }

  const { data: templateRecipients } = await supabase
    .from("signature_recipients")
    .select("signature_position, sign_order, role")
    .eq("document_id", templateDocumentId)
    .order("sign_order");

  const position =
    templateRecipients?.[0]?.signature_position ??
    firstSignaturePosition(template.document_fields) ??
    null;

  const stamp = await resolveBusinessStamp(supabase, opts);
  const docId = await insertClonedDocument(supabase, {
    tenant_id: effectiveTenantId,
    title: opts.documentTitle || template.title,
    content: template.content,
    file_url: template.file_url,
    document_type: template.document_type,
    status: "draft",
    created_by: opts.createdBy,
    is_template: false,
    document_fields: documentFields,
    lead_id: opts.leadId ?? null,
    client_id: opts.clientId ?? null,
    business_stamp_name: stamp.name,
    business_stamp_company_id: stamp.companyId,
  });

  const fieldPrefill = buildFieldPrefillFromContact(
    documentFields,
    {
      ...contactDetails,
      name: recipientName,
      email: recipientEmail,
      companyName: stamp.name ?? contactDetails?.companyName,
    },
    0,
    opts.fieldMap,
  );

  await insertSignatureRecipient(supabase, {
    document_id: docId,
    tenant_id: effectiveTenantId,
    name: recipientName,
    email: recipientEmail,
    sign_order: 1,
    signature_position: position,
    role: templateRecipients?.[0]?.role || "signer",
    field_values: fieldPrefill,
  });

  return docId;
}
