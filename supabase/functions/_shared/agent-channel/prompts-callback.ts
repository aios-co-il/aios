import type { ChannelProvider } from "./types.ts";
import { publicApiUrl } from "../public-api/url.ts";

export function buildCallbackInstructions(args: {
  origin: ChannelProvider;
  conversationId: string;
  sessionId: string;
  tenantId: string;
  token: string;
  parliamentRound?: number;
  readOnly?: boolean;
  callbackIntent?: "default" | "meeting_summary";
}): string {
  const supabaseUrl = publicApiUrl();
  const roundLine = args.parliamentRound
    ? `This is parliament round ${args.parliamentRound}. Do not open another parliament.\n`
    : "";
  const ro = args.readOnly
    ? `READ-ONLY: do not open PRs, edit production, deploy, or write data. Analysis only.\n`
    : "";
  const workspaceDelivery =
    args.origin === "codex" || args.origin === "chatgpt"
      ? `For Codex/ChatGPT Workspace: deliver via the HTTP POST below (same Supabase project that dispatched you). ` +
        `Do NOT use MCP reply_to_aios_session unless that MCP server's URL is exactly ${supabaseUrl}.\n`
      : "";
  return (
    `\n\n--- DELIVER THE ANSWER BACK TO AIOS (required) ---\n` +
    `You are talking to the user through Carmen's Command Center. When you finish, ` +
    `return the full answer into the same AIOS conversation. Do NOT call ask_carmen or ask_cursor to deliver it.\n` +
    workspaceDelivery +
    roundLine +
    ro +
    `aios_conversation_id (MCP field conversation_id): ${args.conversationId}\n` +
    `aios_session_id (MCP field session_id): ${args.sessionId}\n` +
    `origin: ${args.origin}\n` +
    `aios_tenant_id (MCP field tenant_id when required): ${args.tenantId}\n\n` +
    (args.callbackIntent === "meeting_summary"
      ? `MEETING SUMMARY: do not edit the repository, do not open a pull request, and do not add a preview URL. ` +
        `The content you send back must be only the Hebrew Markdown meeting summary.\n\n`
      : `When you changed code, your answer MUST include the Vercel Preview URL for this branch and the PR (or merge) link ` +
        `so the user can verify before production publish.\n\n`) +
    `Preferred: call MCP tool reply_to_aios_session with conversation_id=aios_conversation_id, ` +
    `session_id=aios_session_id, and content=<your full answer>, ` +
    `plus a one-time idempotency_key.\n\n` +
    (workspaceDelivery
      ? ""
      : `On work that takes more than a few minutes, call MCP tool publish_aios_progress with the same ids ` +
        `and a one-line status every few steps. It does not end your turn.\n` +
        `To return a file you made (image, video, audio, document), call MCP tool upload_aios_file, ` +
        `PUT the bytes to its upload_url, and list its path in attachments of reply_to_aios_session.\n\n`) +
    `Fallback HTTP POST ${supabaseUrl}/functions/v1/agent-channel-callback\n` +
    `Headers:\n` +
    `  Authorization: Bearer ${args.token}\n` +
    `  Content-Type: application/json\n` +
    `  Idempotency-Key: <same key>\n` +
    `Body JSON: { "conversation_id": "${args.conversationId}", "session_id": "${args.sessionId}", ` +
    `"origin": "${args.origin}", "tenant_id": "${args.tenantId}", "content": "<full answer>" }\n`
  );
}
