import { isGroupChatId } from "../../_shared/carmen-session-identity.ts";
import { putUpForSigning } from "../../_shared/signature-upload/put-up-for-signing.ts";
import { readRequest } from "../../_shared/signature-upload/request.ts";
import type { ToolExecutionContext } from "../tool-context.ts";
import { signatureAuthor } from "./signature-author.ts";
import { readSignaturePdf, type SignaturePdfPorts } from "./signature-pdf.ts";

/**
 * create_signature_document: a PDF from a WhatsApp message, one attached in the chat, or one a
 * coding agent uploaded, becomes a signature document of the caller's own org, and the caller gets each signer's link. It sends
 * nothing and signs nothing; a refusal throws and keeps nothing.
 */
export async function executeCreateSignatureDocument(
  args: Record<string, unknown>,
  context: ToolExecutionContext,
  ports: SignaturePdfPorts,
) {
  // Whoever opens a signing link signs as its signer, so a link never goes into a group.
  if (isGroupTurn(context)) {
    throw new Error(
      "signing links are personal: ask for this in a private chat, not in a group",
    );
  }
  const { name, email, ...owner } = await signatureAuthor(context);
  const request = readRequest(args, { name, email });
  const file = await readSignaturePdf(args, context, owner.userId, ports);
  return await putUpForSigning(context.supabase, owner, request, file);
}

function isGroupTurn({
  waChatScope,
  waNotify,
}: Pick<ToolExecutionContext, "waChatScope" | "waNotify">): boolean {
  return (
    waChatScope?.is_group === true ||
    waNotify?.is_group === true ||
    isGroupChatId(waChatScope?.chat_id ?? waNotify?.chat_id ?? "")
  );
}
