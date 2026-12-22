/**
 * carmen-project-reply writes a Claude project's answer into the Carmen conversation that asked
 * (aios#1624) and sends it back to the WhatsApp chat the request came from. The project calls
 * claude_project_reply(request_id, text[, file links]) through its Supabase connector; that
 * SECURITY DEFINER function posts here with the shared bearer (CLAUDE_MCP_BEARER) from Vault.
 * Files are kept under the answer in the chat; WhatsApp gets a link to each, and the first
 * ogg/opus file goes as a voice note (aios#1671) or not at all. Each answer goes once (once.ts).
 * With `voice: true` and no such file, the answer is spoken here and sent the same way; a request
 * the user sent as a voice note is answered that way too unless the project passes `voice: false`
 * (David, 11.12: a voice question gets a voice answer).
 *
 * The request id is the whole address: carmen_project_requests (service role only) holds the
 * tenant, the conversation and the chat, so a project can answer only where it was asked.
 *
 * Body: { request_id, content, files?, voice? } → { ok, message_id, whatsapp: "sent" | "failed" | "none" }, or { ok, duplicate: true } for a resend
 */
import { corsHeaders } from "../_shared/cors.ts";
import { bearerToken } from "../_shared/automation-run-auth.ts";
import {
  isServiceKey,
  timingSafeEqualStr,
} from "../_shared/timing-safe-equal.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";
import type { CarmenWaNotify } from "../_shared/carmen-session-identity.ts";
import { projectHeader } from "../_shared/project-routes/prefix.ts";
import {
  type ProjectFileStore,
  projectFileStore,
} from "../_shared/project-routes/files.ts";
import { renewRequestFocus } from "../_shared/project-routes/focus-store.ts";
import { loadRequest, readBody } from "./request.ts";
import { markReplied, saveAnswer } from "./answer-store.ts";
import { type Fetcher, keepReplyFiles, withLinks } from "./files.ts";
import { sendVoiceNote } from "./voice-note.ts";
import { type Speaker, withSpokenAnswer } from "./spoken-answer.ts";
import { answerOnWhatsApp } from "./whatsapp-answer.ts";
import { saveSummaryAnswer } from "./summary-answer.ts";
import { claimReply, releaseReply } from "./once.ts";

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
  /** Sends an ogg/opus file as a voice note to the originating chat; true when it was sent. */
  sendWhatsAppVoice?: (
    sb: DbClient,
    target: CarmenWaNotify,
    audioUrl: string,
  ) => Promise<boolean>;
  /** Speaks an answer as ogg/opus when the project asks for voice. */
  speak?: Speaker;
  logger?: Pick<Console, "error">;
  /** Where the answer's files are kept; the service client's storage by default. */
  fileStore?: (sb: DbClient) => ProjectFileStore;
  /** Downloads the answer's files; `fetch` by default. */
  fetcher?: Fetcher;
  /** Claims one delivery of this answer; false when it already went out. */
  claim?: typeof claimReply;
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
      if (request.kind === "meeting_summary") {
        return json(await saveSummaryAnswer(sb, request, body.content, logger));
      }
      if (!(await (deps.claim ?? claimReply)(sb, request, body.content))) {
        return json({ ok: true, duplicate: true, whatsapp: "duplicate" });
      }
      const text = `${projectHeader(request.label, request.emoji)}\n${body.content}`;
      const store = (deps.fileStore ?? projectFileStore)(sb);
      const files = await withSpokenAnswer(
        await keepReplyFiles(
          store,
          request.tenant_id,
          body.files,
          deps.fetcher,
        ),
        {
          voice: body.voice ?? request.reply_whatsapp?.voice_note === true,
          content: body.content,
          tenantId: request.tenant_id,
          speechVoice: request.voice,
        },
        deps.speak,
        store,
        logger,
      );
      const kept = files.flatMap((f) => (f.kept ? [f.attachment] : []));
      const messageId = await saveAnswer(
        sb,
        request,
        withLinks(
          text,
          files.filter((file) => !file.kept),
        ),
        kept,
      );
      const voice = await sendVoiceNote(
        sb,
        deps,
        store,
        request,
        files,
        logger,
      );
      const whatsapp = await answerOnWhatsApp(
        sb,
        deps.sendWhatsApp,
        request,
        withLinks(
          text,
          files.filter((file) => file !== voice),
        ),
        logger,
      );
      await markReplied(sb, request, logger);
      await renewRequestFocus(sb, request);
      return json({ ok: true, message_id: messageId, whatsapp });
    } catch (error) {
      logger.error(
        "[carmen-project-reply] failed",
        error instanceof Error ? error.message : String(error),
      );
      await releaseReply(sb, { id: body.requestId }, body.content);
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

/** A JSON response with CORS headers. */
function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
