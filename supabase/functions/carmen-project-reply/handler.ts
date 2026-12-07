/**
 * carmen-project-reply writes a Claude project's answer into the Carmen conversation that asked
 * (aios#1624) and sends it back to the WhatsApp chat the request came from. The project calls
 * claude_project_reply(request_id, text[, file links]) through its Supabase connector; that
 * SECURITY DEFINER function posts here with the shared bearer (CLAUDE_MCP_BEARER) from Vault.
 * Files are kept and shown under the answer in the chat; WhatsApp gets a link to each.
 *
 * The request id is the whole address: carmen_project_requests (service role only) holds the
 * tenant, the conversation and the chat, so a project can answer only where it was asked.
 *
 * Body: { request_id, content, files? } → { ok, message_id, whatsapp: "sent" | "failed" | "none" }
 */
import { corsHeaders } from "../_shared/cors.ts";
import { bearerToken } from "../_shared/automation-run-auth.ts";
import {
  isServiceKey,
  timingSafeEqualStr,
} from "../_shared/timing-safe-equal.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";
import type { CarmenWaNotify } from "../_shared/carmen-session-identity.ts";
import { insertMessage } from "../_shared/agent-channel/store.ts";
import { projectHeader } from "../_shared/project-routes/prefix.ts";
import type { ChannelAttachment } from "../_shared/agent-channel/types.ts";
import {
  type ProjectFileStore,
  projectFileStore,
} from "../_shared/project-routes/files.ts";
import { loadRequest, readBody, type ProjectRequest } from "./request.ts";
import { type Fetcher, keepReplyFiles, withLinks } from "./files.ts";
import { answerOnWhatsApp } from "./whatsapp-answer.ts";

export type ProjectReplyDeps = {
  bearerSecret: string | null;
  serviceRoleKey: string | null;
  createSupabase: () => DbClient;
  /** Sends the text to the originating chat; true when it was sent. */
  sendWhatsApp: (
    sb: DbClient,
    target: CarmenWaNotify,
    text: string,
  ) => Promise<boolean>;
  logger?: Pick<Console, "error">;
  /** Where the answer's files are kept; the service client's storage by default. */
  fileStore?: (sb: DbClient) => ProjectFileStore;
  /** Downloads the answer's files; `fetch` by default. */
  fetcher?: Fetcher;
};

/** The handler, with secrets, client and WhatsApp sender injected. */
export function createProjectReplyHandler(deps: ProjectReplyDeps) {
  const logger = deps.logger ?? console;

  return async function handle(req: Request): Promise<Response> {
    if (req.method === "OPTIONS") {
      return new Response("ok", { headers: corsHeaders });
    }
    if (req.method !== "POST") {
      return json({ error: "POST only" }, 405);
    }
    if (!authorized(req.headers.get("authorization"), deps)) {
      return json({ error: "unauthorized" }, 401);
    }
    const body = await readBody(req);
    if (!body) {
      return json({ error: "request_id and content are required" }, 400);
    }

    const sb = deps.createSupabase();
    try {
      const request = await loadRequest(sb, body.requestId);
      if (!request) {
        return json({ error: "unknown request" }, 404);
      }
      const text = `${projectHeader(request.label, request.emoji)}\n${body.content}`;
      const files = await keepReplyFiles(
        (deps.fileStore ?? projectFileStore)(sb),
        request.tenant_id,
        body.files,
        deps.fetcher,
      );
      const kept = files.flatMap((file) =>
        file.kept ? [file.attachment] : [],
      );
      const messageId = await saveAnswer(
        sb,
        request,
        withLinks(
          text,
          files.filter((file) => !file.kept),
        ),
        kept,
      );
      const whatsapp = await answerOnWhatsApp(
        sb,
        deps.sendWhatsApp,
        request,
        withLinks(text, files),
        logger,
      );
      await markReplied(sb, request, logger);
      return json({ ok: true, message_id: messageId, whatsapp });
    } catch (error) {
      logger.error(
        "[carmen-project-reply] failed",
        error instanceof Error ? error.message : String(error),
      );
      return json({ ok: false, error: "internal error" }, 500);
    }
  };
}

/** Whether the bearer is the shared Claude secret or this project's service-role key. */
function authorized(
  header: string | null,
  deps: Pick<ProjectReplyDeps, "bearerSecret" | "serviceRoleKey">,
): boolean {
  const token = bearerToken(header);
  if (!token) {
    return false;
  }
  const secret = (deps.bearerSecret || "").trim();
  return (
    (secret !== "" && timingSafeEqualStr(token, secret)) ||
    isServiceKey(token, (deps.serviceRoleKey || "").trim())
  );
}

/** Writes the answer, with its kept files, where the open chat shows it at once. */
async function saveAnswer(
  sb: DbClient,
  request: ProjectRequest,
  text: string,
  attachments: Array<ChannelAttachment>,
): Promise<string> {
  const { row } = await insertMessage(sb, {
    tenant_id: request.tenant_id,
    conversation_id: request.conversation_id,
    role: "assistant",
    speaker: "claude",
    channel: "claude",
    content: text,
    metadata: {
      project_label: request.label,
      project_request_id: request.id,
      ...(attachments.length ? { attachments } : {}),
    },
  });
  return row.id;
}

/** Records when the project last answered; a failed write is logged, the answer stands. */
async function markReplied(
  sb: DbClient,
  request: ProjectRequest,
  logger: Pick<Console, "error">,
): Promise<void> {
  const { error } = await sb
    .from("carmen_project_requests")
    .update({ last_reply_at: new Date().toISOString() })
    .eq("tenant_id", request.tenant_id)
    .eq("id", request.id);
  if (error) {
    logger.error(
      `[carmen-project-reply] last_reply_at for ${request.id}: ${error.message}`,
    );
  }
}

/** A JSON response with CORS headers. */
function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
