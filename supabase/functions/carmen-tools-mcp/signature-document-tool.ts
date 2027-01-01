/**
 * create_signature_document: a PDF a coding agent uploaded becomes a signature document of the org,
 * and the agent gets each signer's link. It sends nothing and signs nothing.
 */
import {
  AGENT_UPLOADS_BUCKET,
  uploadPathOf,
} from "../_shared/agent-uploads/path.ts";
import { MAX_FILE_BYTES } from "../_shared/agent-uploads/store.ts";
import { tenantUserAccess } from "../_shared/auth/tenant-access.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";
import type { Ctx } from "./direct-runner.ts";
import { readPdfPages } from "./signature-document/pdf-pages.ts";
import { placeFields } from "./signature-document/place-fields.ts";
import { readRequest } from "./signature-document/request.ts";
import { saveForSigning } from "./signature-document/save-document.ts";
import { NAME } from "./signature-document/tool-schema.ts";

export function isSignatureDocumentTool(name: string): boolean {
  return name === NAME;
}

/** Creates the document in the connection's org and returns its links; throws, keeping nothing, when it can't. */
export async function createSignatureDocument(
  db: DbClient,
  ctx: Pick<Ctx, "tenantId" | "userId">,
  args: Record<string, unknown>,
) {
  const request = readRequest(args);
  const path = uploadPathOf(request.filePath, ctx.tenantId);
  if (!path || !/\.pdf$/i.test(path)) {
    throw new Error(
      "file_path must be the path of a PDF that get_file_upload_links returned",
    );
  }
  await requireMember(db, ctx);

  const bytes = await downloadUpload(db, path);
  const pages = await readPdfPages(bytes);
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
    ...ctx,
    title: request.title,
    fileName: path.slice(path.lastIndexOf("/") + 1),
    bytes,
    fields,
    signers: request.signers,
  });
  return {
    document_id: documentId,
    title: request.title,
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

/** The rule of the signature tables' own policies, which the service client skips. */
async function requireMember(
  db: DbClient,
  { tenantId, userId }: Pick<Ctx, "tenantId" | "userId">,
): Promise<void> {
  const access = await tenantUserAccess(db, tenantId, userId);
  if (!access.member && !access.superAdmin) {
    throw new Error("no access to this organization's signatures");
  }
}

async function downloadUpload(db: DbClient, path: string): Promise<Uint8Array> {
  const { data, error } = await db.storage
    .from(AGENT_UPLOADS_BUCKET)
    .download(path);
  if (error || !data?.size) {
    console.warn(`[signature-document] ${path} not read:`, error?.message);
    throw new Error("the PDF was not uploaded, or it is empty");
  }
  if (data.size > MAX_FILE_BYTES) {
    throw new Error("the PDF is over 16 MB");
  }
  return new Uint8Array(await data.arrayBuffer());
}

/** Stops before anyone signs a page whose signature would be printed in another place. */
function refuseShiftedPages(shifted: Array<number>, used: Array<number>): void {
  const bad = shifted.filter((page) => used.includes(page));
  if (bad.length) {
    throw new Error(
      `page ${bad.join(", ")} is turned or cropped, so a signature would be printed in the wrong place. Save the PDF again with upright, uncropped pages and upload it`,
    );
  }
}
