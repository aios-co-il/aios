/**
 * A PDF becomes a signature document of the org, and the caller gets each signer's link. It sends
 * nothing and signs nothing.
 */
import type { DbClient } from "../supabase-clients.ts";
import { readPdfPages } from "./pdf-pages.ts";
import { placeFields } from "./place-fields.ts";
import type { SignatureDocumentRequest } from "./request.ts";
import { saveForSigning } from "./save-document.ts";

/** Whose document it is: both come from the verified caller, never from a tool's arguments. */
export type DocumentOwner = { tenantId: string; userId: string };

/** The PDF, as bytes, and the name it is kept under. */
export type PdfFile = { bytes: Uint8Array; fileName: string };

/** Creates the document and returns its links; throws, keeping nothing, when it can't. */
export async function putUpForSigning(
  db: DbClient,
  owner: DocumentOwner,
  request: SignatureDocumentRequest,
  file: PdfFile,
) {
  const pages = await readPdfPages(file.bytes);
  const fields = placeFields(
    request.fields,
    request.signers.length,
    pages.count,
  );
  refuseShiftedPages(
    pages.shifted,
    fields.map((field) => field.position.page),
  );

  const { documentId, signingLinks } = await saveForSigning(db, {
    ...owner,
    ...file,
    title: request.title,
    fields,
    signers: request.signers,
  });
  return {
    document_id: documentId,
    title: request.title,
    file: file.fileName,
    pages: pages.count,
    signers: signingLinks.map(({ name, email, url }) => ({
      name,
      email,
      signing_link: url,
    })),
    fields: fields.map(({ type, position, recipient_index = 0 }) => ({
      type,
      signer: recipient_index + 1,
      ...position,
    })),
    sent: false,
  };
}

/** Stops before anyone signs a page whose signature would be printed in another place. */
function refuseShiftedPages(shifted: Array<number>, used: Array<number>): void {
  const bad = shifted.filter((page) => used.includes(page));
  if (bad.length) {
    throw new Error(
      `page ${bad.join(", ")} is turned or cropped, so a signature would be printed in the wrong place. Save the PDF again with upright, uncropped pages`,
    );
  }
}
