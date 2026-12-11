import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";

/** Statuses in which a document can still be sent and signed. */
export const SIGNABLE_STATUSES = ["draft", "pending", "partially_signed"];

/**
 * Loads a signable document of the tenant and its signers in order, and
 * moves a draft to pending.
 */
export async function loadSignableDocument(
  supabase: SupabaseClient,
  documentId: string,
  tenantId: string,
) {
  const { data: doc, error: docError } = await supabase
    .from("signature_documents")
    .select("id, title, status, tenant_id")
    .eq("id", documentId)
    .eq("tenant_id", tenantId)
    .maybeSingle();
  if (docError || !doc) {
    throw new Error("מסמך חתימה לא נמצא");
  }
  if (!SIGNABLE_STATUSES.includes(doc.status)) {
    throw new Error("document_not_signable");
  }

  const { data: recipients, error: recError } = await supabase
    .from("signature_recipients")
    .select("id, name, email, sign_token")
    .eq("document_id", documentId)
    .order("sign_order");
  if (recError) {
    throw recError;
  }
  if (!recipients?.length) {
    throw new Error("אין חותמים במסמך");
  }

  if (doc.status === "draft") {
    const { error: statusError } = await supabase
      .from("signature_documents")
      .update({ status: "pending", updated_at: new Date().toISOString() })
      .eq("id", documentId)
      .eq("status", "draft");
    if (statusError) {
      throw statusError;
    }
  }

  return { doc, recipients };
}
