/**
 * The PDF create_signature_document was pointed at: a WhatsApp message's file, a file the person
 * attached in the chat, or an agent's upload.
 */
import { COMMAND_CENTER_FILES_BUCKET } from "../../_shared/agent-channel/attachment-bucket.ts";
import {
  lastChatPdf,
  ownChatFilePath,
} from "../../_shared/agent-channel/chat-file-path.ts";
import {
  AGENT_UPLOADS_BUCKET,
  uploadPathOf,
} from "../../_shared/agent-uploads/path.ts";
import { MAX_FILE_BYTES } from "../../_shared/agent-uploads/store.ts";
import type { fetchPublic } from "../../_shared/public-fetch.ts";
import type { PdfFile } from "../../_shared/signature-upload/put-up-for-signing.ts";
import type { MessageMediaUrl } from "../tool-execution/own-org-media-url.ts";
import type { ToolExecutionContext } from "../tool-context.ts";

/** What reading a message's file needs beyond the database; tests pass fakes. */
export type SignaturePdfPorts = {
  messageMediaUrl: MessageMediaUrl;
  download: typeof fetchPublic;
};

const DOWNLOAD_TIMEOUT_MS = 40_000;

export async function readSignaturePdf(
  args: { message_id?: unknown; chat_file?: unknown; file_path?: unknown },
  context: ToolExecutionContext,
  /** The person asking, already checked: a chat file is read from their own folder only. */
  userId: string,
  ports: SignaturePdfPorts,
): Promise<PdfFile> {
  if (args.message_id) {
    return await messagePdf(String(args.message_id), ports);
  }
  if (args.chat_file) {
    return await chatPdf(args.chat_file, context, userId);
  }
  // Only the MCP tools hand out upload paths, so a chat never names another person's upload.
  if (context.surface === "agent_direct" && args.file_path) {
    return await uploadedPdf(args.file_path, context);
  }
  throw new Error(
    "name the PDF: message_id of the WhatsApp message that carries it, chat_file of a file attached in the chat, or from the MCP tools file_path of an upload",
  );
}

async function messagePdf(
  messageId: string,
  ports: SignaturePdfPorts,
): Promise<PdfFile> {
  const link = await ports.messageMediaUrl(messageId);
  if ("error" in link) {
    throw new Error(link.error);
  }
  const file = await ports.download(link.url, {
    timeoutMs: DOWNLOAD_TIMEOUT_MS,
    maxBytes: MAX_FILE_BYTES,
    accept: "application/pdf",
  });
  if (!file.ok || !file.bytes.length) {
    throw new Error(
      `the message's file was not read: ${file.error ?? "it is empty"}`,
    );
  }
  return { bytes: file.bytes, fileName: "whatsapp.pdf" };
}

async function chatPdf(
  chatFile: unknown,
  { supabase }: ToolExecutionContext,
  userId: string,
): Promise<PdfFile> {
  const path =
    chatFile === "last"
      ? await lastChatPdf(supabase, userId)
      : ownChatFilePath(chatFile, userId);
  if (!path || !/\.pdf$/i.test(path)) {
    throw new Error(
      "chat_file must name a PDF that this user attached in the chat, or be 'last' for one from the last hour",
    );
  }
  return await storedPdf(supabase, COMMAND_CENTER_FILES_BUCKET, path);
}

async function uploadedPdf(
  filePath: unknown,
  { supabase, tenantId }: ToolExecutionContext,
): Promise<PdfFile> {
  const path = uploadPathOf(filePath, tenantId);
  if (!path || !/\.pdf$/i.test(path)) {
    throw new Error(
      "file_path must be the path of a PDF that get_file_upload_links returned",
    );
  }
  return await storedPdf(supabase, AGENT_UPLOADS_BUCKET, path);
}

/** A PDF of ours; `path` was already held to the folder the caller may read. */
async function storedPdf(
  supabase: ToolExecutionContext["supabase"],
  bucket: string,
  path: string,
): Promise<PdfFile> {
  const { data, error } = await supabase.storage.from(bucket).download(path);
  if (error || !data?.size) {
    console.warn(`[signature-document] ${path} not read:`, error?.message);
    throw new Error("the PDF was not uploaded, or it is empty");
  }
  if (data.size > MAX_FILE_BYTES) {
    throw new Error("the PDF is over 16 MB");
  }
  return {
    bytes: new Uint8Array(await data.arrayBuffer()),
    fileName: path.slice(path.lastIndexOf("/") + 1),
  };
}
