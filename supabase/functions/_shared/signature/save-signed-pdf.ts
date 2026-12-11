import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";

/**
 * Copies the signed PDF into the linked lead's or client's attachments and
 * stamps the document as saved. Returns false when it has neither.
 */
export async function saveSignedPdfToEntity(
  supabase: SupabaseClient,
  opts: {
    documentId: string;
    tenantId: string;
    signedStoragePath: string;
    title: string;
    leadId?: string | null;
    clientId?: string | null;
  },
): Promise<boolean> {
  const { documentId, tenantId, signedStoragePath, title, leadId, clientId } =
    opts;
  const entityId = leadId || clientId;
  if (!entityId) {
    return false;
  }

  const { data: fileData, error: downloadError } = await supabase.storage
    .from("signature-documents")
    .download(signedStoragePath);
  if (downloadError || !fileData) {
    throw downloadError || new Error("failed_to_download_signed_pdf");
  }

  const entityType = leadId ? "lead" : "client";
  const attachPath = `${tenantId}/${entityType}/${entityId}/${Date.now()}_${safeStorageFileName(title)}`;

  const { error: uploadError } = await supabase.storage
    .from("entity-attachments")
    .upload(attachPath, fileData, {
      contentType: "application/pdf",
      upsert: false,
    });
  if (uploadError) {
    throw uploadError;
  }

  await appendEntityAttachment(
    supabase,
    leadId ? "leads" : "clients",
    entityId,
    {
      name: `${title} (חתום).pdf`,
      path: attachPath,
      type: "application/pdf",
      size: fileData.size,
      uploaded_at: new Date().toISOString(),
    },
  );

  await supabase
    .from("signature_documents")
    .update({
      saved_to_entity_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", documentId);

  return true;
}

/** Adds a file to the lead's or client's attachments list. */
async function appendEntityAttachment(
  supabase: SupabaseClient,
  table: "leads" | "clients",
  entityId: string,
  newAttachment: Record<string, unknown>,
) {
  const { data: entity, error: entityError } = await supabase
    .from(table)
    .select("attachments")
    .eq("id", entityId)
    .maybeSingle();
  if (entityError || !entity) {
    throw entityError || new Error("entity_not_found");
  }

  const existing = Array.isArray(entity.attachments) ? entity.attachments : [];
  const { error: updateError } = await supabase
    .from(table)
    .update({
      attachments: [...existing, newAttachment],
      updated_at: new Date().toISOString(),
    })
    .eq("id", entityId);
  if (updateError) {
    throw updateError;
  }
}

/** A storage-safe file name from the document title. */
function safeStorageFileName(title: string): string {
  const base = title
    .replace(/[/\\]/g, "_")
    .replace(/[^a-zA-Z0-9_-]/g, "_")
    .replace(/_+/g, "_")
    .slice(0, 40);
  return (base || "signed_document") + ".pdf";
}
