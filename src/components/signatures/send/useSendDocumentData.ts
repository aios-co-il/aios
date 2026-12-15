import { skipToken, useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { parseDocumentFields } from "@/components/signatures/signatureFieldTypes";
import type { SendMode, SendSignatureDialogDoc } from "./sendDialogTypes";

const EMPTY_RECIPIENTS: Array<{ name: string; email: string }> = [];

async function fetchRecipients(documentId: string) {
  const { data, error } = await supabase
    .from("signature_recipients")
    .select("name, email")
    .eq("document_id", documentId)
    .order("sign_order");
  if (error) {
    throw error;
  }
  return data;
}

async function fetchDocumentFields(documentId: string) {
  const { data, error } = await supabase
    .from("signature_documents")
    .select("document_fields")
    .eq("id", documentId)
    .single();
  if (error) {
    throw error;
  }
  return parseDocumentFields(data.document_fields);
}

/** The document's current recipients (direct sends) and its placed fields. */
export function useSendDocumentData(
  open: boolean,
  doc: SendSignatureDialogDoc | null,
  mode: SendMode,
) {
  const documentId = open && doc?.id ? doc.id : null;
  const recipientsFor =
    documentId && mode === "direct" && !doc?.is_template ? documentId : null;

  const {
    data: existingRecipients = EMPTY_RECIPIENTS,
    isLoading: loadingRecipients,
  } = useQuery({
    queryKey: ["signature-recipients-for-send", doc?.id],
    queryFn: recipientsFor ? () => fetchRecipients(recipientsFor) : skipToken,
  });

  const { data: documentFields = [] } = useQuery({
    queryKey: ["signature-doc-fields", doc?.id],
    queryFn: documentId ? () => fetchDocumentFields(documentId) : skipToken,
  });

  return { existingRecipients, loadingRecipients, documentFields };
}
