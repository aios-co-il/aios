/**
 * claude-send-as sends one message that claude_send_as() queued in a
 * person's name (aios#1711). Postgres calls it with CLAUDE_MCP_BEARER and
 * { log_id }; the RPC has already checked the approved list, the hourly
 * limit and duplicates.
 *
 * - Auth fails closed: CLAUDE_MCP_BEARER or the service-role key.
 * - Claims the log row (queued → sending) so a repeated call sends nothing.
 * - Sends through the line's sender function (send.ts) and records the
 *   outcome on the row.
 */

import { corsHeaders } from "../_shared/cors.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";
import { authorizeNotifyRequest } from "../claude-notify/auth.ts";
import { claim, record, sendClaimed } from "./log.ts";
import type { CallFunction } from "./send.ts";

export { functionCaller } from "./call-function.ts";

export type ClaudeSendAsDeps = {
  serviceRoleKey: string;
  bearerSecret?: string | null;
  db: Pick<DbClient, "from">;
  callFunction: CallFunction;
  logger?: Pick<Console, "error" | "warn">;
};

const SEND_AS_CORS = {
  ...corsHeaders,
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

/** The claude-send-as request handler, with env, client and sender calls injected. */
export function createClaudeSendAsHandler(deps: ClaudeSendAsDeps) {
  const logger = deps.logger ?? console;

  return async function handle(req: Request): Promise<Response> {
    if (req.method === "OPTIONS") {
      return new Response("ok", { headers: SEND_AS_CORS });
    }
    if (req.method !== "POST") {
      return json({ error: "POST only" }, 405);
    }
    const auth = authorizeNotifyRequest({
      authorization: req.headers.get("authorization"),
      bearerSecret: deps.bearerSecret,
      serviceRoleKey: deps.serviceRoleKey,
    });
    if (!auth.ok) {
      return json({ error: "unauthorized" }, 401);
    }
    const logId = await readLogId(req);
    if (!logId) {
      logger.warn("[claude-send-as] request without log_id");
      return json({ error: "log_id is required" }, 400);
    }

    try {
      const send = await claim(deps.db, logId);
      if (!send) {
        logger.warn("[claude-send-as] not queued, nothing sent", { logId });
        return json({ status: "not_queued", log_id: logId }, 409);
      }
      const outcome = await sendClaimed(deps.db, deps.callFunction, send);
      await record(deps.db, logId, outcome);
      if (outcome.status !== "sent") {
        logger.error("[claude-send-as] send did not go out", {
          logId,
          status: outcome.status,
          error: outcome.error,
        });
      }
      return json({ log_id: logId, ...outcome });
    } catch (e) {
      const error = e instanceof Error ? e.message : String(e);
      logger.error("[claude-send-as] failed", { logId, error });
      await record(deps.db, logId, {
        status: "failed",
        providerMessageId: null,
        error,
      }).catch((recordError: unknown) =>
        logger.error("[claude-send-as] could not record the failure", {
          logId,
          error: String(recordError),
        }),
      );
      return json({ log_id: logId, status: "failed", error }, 500);
    }
  };
}

/** The body's log_id, or null. */
async function readLogId(req: Request): Promise<string | null> {
  try {
    const body: unknown = await req.json();
    const id =
      body && typeof body === "object" ? Reflect.get(body, "log_id") : null;
    return typeof id === "string" && /^[0-9a-f-]{36}$/i.test(id) ? id : null;
  } catch {
    return null;
  }
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...SEND_AS_CORS, "Content-Type": "application/json" },
  });
}
