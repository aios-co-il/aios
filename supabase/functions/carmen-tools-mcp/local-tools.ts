import {
  CURSOR_HANDOFF_TOOLS,
  callCursorHandoffTool,
  isCursorHandoffTool,
} from "./cursor-handoff-tools.ts";
import {
  isTeamMemoryTool,
  TEAM_MEMORY_TOOLS,
  teamMemoryText,
} from "./team-memory.ts";
import {
  FILE_UPLOAD_TOOLS,
  fileUploadLinks,
  isFileUploadTool,
} from "./file-upload-tool.ts";
import {
  isSendStatusTool,
  SEND_STATUS_TOOLS,
  sendStatus,
} from "./send-status-tool.ts";
import {
  callMediaLibraryTool,
  isMediaLibraryTool,
  MEDIA_LIBRARY_TOOLS,
} from "./media-library-tools.ts";
import {
  createSignatureDocument,
  isSignatureDocumentTool,
} from "./signature-document-tool.ts";
import { SIGNATURE_DOCUMENT_TOOLS } from "./signature-document/tool-schema.ts";
import { serviceClient } from "../_shared/supabase-clients.ts";
import type { Ctx } from "./direct-runner.ts";

const MAX_RESULT = 60_000;

/** Tools this server runs itself, without run-ai-agent: Cursor handoff, team memory, file uploads, send status, the media library and signature documents. */
export const LOCAL_TOOLS = [
  ...CURSOR_HANDOFF_TOOLS,
  ...TEAM_MEMORY_TOOLS,
  ...FILE_UPLOAD_TOOLS,
  ...SEND_STATUS_TOOLS,
  ...MEDIA_LIBRARY_TOOLS,
  ...SIGNATURE_DOCUMENT_TOOLS,
];

export function isLocalTool(name: string): boolean {
  return (
    isCursorHandoffTool(name) ||
    isTeamMemoryTool(name) ||
    isFileUploadTool(name) ||
    isSendStatusTool(name) ||
    isMediaLibraryTool(name) ||
    isSignatureDocumentTool(name)
  );
}

/** The text an MCP client receives for a local tool call. */
export async function callLocalTool(
  name: string,
  args: Record<string, unknown>,
  ctx: Ctx,
): Promise<string> {
  if (isCursorHandoffTool(name)) {
    const result = await callCursorHandoffTool(name, args, ctx.tenantId);
    return JSON.stringify(result).slice(0, MAX_RESULT);
  }
  if (isFileUploadTool(name)) {
    const links = await fileUploadLinks(serviceClient(), ctx.tenantId, args);
    return JSON.stringify(links);
  }
  if (isSendStatusTool(name)) {
    const status = await sendStatus(serviceClient(), ctx.tenantId, args);
    return JSON.stringify(status);
  }
  if (isMediaLibraryTool(name)) {
    const result = await callMediaLibraryTool(serviceClient(), ctx, name, args);
    return JSON.stringify(result);
  }
  if (isSignatureDocumentTool(name)) {
    return JSON.stringify(
      await createSignatureDocument(serviceClient(), ctx, args),
    );
  }
  return teamMemoryText(ctx, name, args);
}
