/** Keeps the PDF and its document with the signatures of the org, as the signatures screen does. */
import { buildFieldPrefillFromContact } from "../../_shared/signature/document-fields.ts";
import {
  isSignatureFieldType,
  type DocumentField,
} from "../../_shared/signature/field-types.ts";
import { prepareSignatureDocumentForSigning } from "../../_shared/signature/prepare-signing.ts";
import type { DbClient } from "../../_shared/supabase-clients.ts";
import type { Signer } from "./request.ts";

const BUCKET = "signature-documents";

export type NewDocument = {
  tenantId: string;
  userId: string;
  title: string;
  fileName: string;
  bytes: Uint8Array;
  fields: Array<DocumentField>;
  signers: Array<Signer>;
};

/**
 * Saves the document and opens it for signing, without emailing anyone. A step that fails takes
 * back the ones before it.
 */
export async function saveForSigning(db: DbClient, doc: NewDocument) {
  const path = `${doc.tenantId}/${crypto.randomUUID()}_${doc.fileName}`;
  const { error } = await db.storage
    .from(BUCKET)
    .upload(path, doc.bytes, { contentType: "application/pdf" });
  if (error) {
    throw new Error(`the file was not saved: ${error.message}`);
  }

  let documentId: string | null = null;
  try {
    documentId = await insertDocument(db, doc, path);
    await insertSigners(db, doc, documentId);
    return await prepareSignatureDocumentForSigning(db, {
      documentId,
      tenantId: doc.tenantId,
      createdBy: doc.userId,
    });
  } catch (failure) {
    await takeBack(db, doc.tenantId, documentId, path);
    throw failure;
  }
}

async function insertDocument(
  db: DbClient,
  doc: NewDocument,
  path: string,
): Promise<string> {
  const { data, error } = await db
    .from("signature_documents")
    .insert({
      tenant_id: doc.tenantId,
      title: doc.title,
      file_url: path,
      document_type: "uploaded",
      status: "draft",
      created_by: doc.userId,
      document_fields: doc.fields,
    })
    .select("id")
    .single();
  if (error) {
    throw new Error(`the document was not saved: ${error.message}`);
  }
  return data.id;
}

async function insertSigners(
  db: DbClient,
  doc: NewDocument,
  documentId: string,
): Promise<void> {
  const rows = doc.signers.map((signer, index) => ({
    document_id: documentId,
    tenant_id: doc.tenantId,
    name: signer.name,
    email: signer.email,
    sign_order: index + 1,
    signature_position: doc.fields.find(
      (field) =>
        field.recipient_index === index && isSignatureFieldType(field.type),
    )?.position,
    field_values: buildFieldPrefillFromContact(doc.fields, signer, index),
  }));
  const { error } = await db.from("signature_recipients").insert(rows);
  if (error) {
    throw new Error(`the signers were not saved: ${error.message}`);
  }
}

/** Removes what was saved; its signers and events go with the document. */
async function takeBack(
  db: DbClient,
  tenantId: string,
  documentId: string | null,
  path: string,
): Promise<void> {
  if (documentId) {
    const { error } = await db
      .from("signature_documents")
      .delete()
      .eq("id", documentId)
      .eq("tenant_id", tenantId);
    if (error) {
      // The document still names the file, so the file stays too.
      console.error("[signature-document] not removed:", error.message);
      return;
    }
  }
  const { error } = await db.storage.from(BUCKET).remove([path]);
  if (error) {
    console.error("[signature-document] file not removed:", error.message);
  }
}
