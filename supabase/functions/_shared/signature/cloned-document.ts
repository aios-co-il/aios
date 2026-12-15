import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";

import type { SignatureContact } from "./contact.ts";
import { omitColumns } from "./omit-columns.ts";

type ClonedDocumentRow = {
  tenant_id: string;
  title: string;
  content: unknown;
  file_url: unknown;
  document_type: unknown;
  status: string;
  created_by: string;
  is_template: boolean;
  document_fields: Array<unknown>;
  lead_id: string | null;
  client_id: string | null;
  business_stamp_name: string | null;
  business_stamp_company_id: string | null;
};

/**
 * The business stamp of a new document: the client's name, else the lead's
 * company or contact name; the contact's company and id number win.
 */
export async function resolveBusinessStamp(
  supabase: SupabaseClient,
  opts: {
    clientId?: string;
    leadId?: string;
    contactDetails?: SignatureContact;
  },
): Promise<{ name: string | null; companyId: string | null }> {
  let businessStampName: string | null = null;
  let businessStampCompanyId: string | null = null;
  if (opts.clientId) {
    const { data: client } = await supabase
      .from("clients")
      .select("name")
      .eq("id", opts.clientId)
      .maybeSingle();
    businessStampName = client?.name ?? null;
  } else if (opts.leadId) {
    const { data: lead } = await supabase
      .from("leads")
      .select("company_name, contact_name")
      .eq("id", opts.leadId)
      .maybeSingle();
    businessStampName = lead?.company_name || lead?.contact_name || null;
  }
  if (opts.contactDetails?.companyName) {
    businessStampName = opts.contactDetails.companyName;
  }
  if (opts.contactDetails?.idNumber) {
    businessStampCompanyId = opts.contactDetails.idNumber;
  }
  return { name: businessStampName, companyId: businessStampCompanyId };
}

/**
 * Inserts the cloned document. Databases without `document_fields`, the
 * lead/client links or the business stamp columns get the row without them.
 */
export async function insertClonedDocument(
  supabase: SupabaseClient,
  insertPayload: ClonedDocumentRow,
): Promise<string> {
  let docResult = await supabase
    .from("signature_documents")
    .insert(insertPayload)
    .select("id")
    .single();
  if (docResult.error?.message?.includes("document_fields")) {
    docResult = await supabase
      .from("signature_documents")
      .insert(omitColumns(insertPayload, ["document_fields"]))
      .select("id")
      .single();
  }
  if (
    docResult.error?.message?.includes("lead_id") ||
    docResult.error?.message?.includes("client_id") ||
    docResult.error?.message?.includes("business_stamp")
  ) {
    docResult = await supabase
      .from("signature_documents")
      .insert(
        omitColumns(insertPayload, [
          "document_fields",
          "lead_id",
          "client_id",
          "business_stamp_name",
          "business_stamp_company_id",
        ]),
      )
      .select("id")
      .single();
  }
  const doc = docResult.data;
  const docError = docResult.error;
  if (docError || !doc) {
    throw docError || new Error("יצירת מסמך נכשלה");
  }
  return doc.id;
}
