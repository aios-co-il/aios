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
import {
  type CallFunction,
  type QueuedSend,
  type SendOutcome,
  sendQueued,
} from "./send.ts";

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
      const outcome = await sendClaimed(deps, send);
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

/** Loads the line and the group, then sends. */
async function sendClaimed(
  deps: ClaudeSendAsDeps,
  send: QueuedSend & { sender_key: string },
): Promise<SendOutcome> {
  const [line, sender] = await Promise.all([
    deps.db
      .from("tenant_integrations")
      .select("integration_type, is_active")
      .eq("id", send.integration_id)
      .eq("tenant_id", send.tenant_id)
      .maybeSingle(),
    deps.db
      .from("claude_send_as_lines")
      .select("sender_user_id")
      .eq("sender_key", send.sender_key)
      .eq("tenant_id", send.tenant_id)
      .maybeSingle(),
  ]);
  if (line.error) {
    throw new Error(`tenant_integrations: ${line.error.message}`);
  }
  if (sender.error) {
    throw new Error(`claude_send_as_lines: ${sender.error.message}`);
  }
  if (!line.data?.is_active) {
    return {
      status: "failed",
      providerMessageId: null,
      error: "the line is not active",
    };
  }
  if (!sender.data) {
    return {
      status: "failed",
      providerMessageId: null,
      error: "the sender has no line",
    };
  }

  let groupId: string | null = null;
  if (send.chat_id.endsWith("@g.us")) {
    const group = await deps.db
      .from("whatsapp_groups")
      .select("id")
      .eq("tenant_id", send.tenant_id)
      .eq("group_chat_id", send.chat_id)
      .limit(1)
      .maybeSingle();
    if (group.error) {
      throw new Error(`whatsapp_groups: ${group.error.message}`);
    }
    groupId = group.data?.id ?? null;
  }

  return sendQueued(
    send,
    {
      integrationType: line.data.integration_type,
      senderUserId: sender.data.sender_user_id,
      groupId,
    },
    deps.callFunction,
  );
}

/** Moves a queued row to sending and returns it; null when it was not queued. */
async function claim(
  db: ClaudeSendAsDeps["db"],
  logId: string,
): Promise<(QueuedSend & { sender_key: string }) | null> {
  const { data, error } = await db
    .from("claude_send_as_log")
    .update({ status: "sending", updated_at: new Date().toISOString() })
    .eq("id", logId)
    .eq("status", "queued")
    .select(
      "id, tenant_id, sender_key, integration_id, chat_id, content, files",
    )
    .maybeSingle();
  if (error) {
    throw new Error(`claude_send_as_log claim: ${error.message}`);
  }
  return data;
}

/** Writes the outcome on the log row. */
async function record(
  db: ClaudeSendAsDeps["db"],
  logId: string,
  outcome: SendOutcome,
): Promise<void> {
  const { error } = await db
    .from("claude_send_as_log")
    .update({
      status: outcome.status,
      provider_message_id: outcome.providerMessageId,
      error: outcome.error,
      updated_at: new Date().toISOString(),
    })
    .eq("id", logId);
  if (error) {
    throw new Error(`claude_send_as_log record: ${error.message}`);
  }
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

/** Calls another edge function of this project with the service-role key. */
export function functionCaller(
  supabaseUrl: string,
  serviceRoleKey: string,
  fetchImpl: typeof fetch = fetch,
): CallFunction {
  return async (name, body) => {
    const res = await fetchImpl(
      `${supabaseUrl.replace(/\/$/, "")}/functions/v1/${name}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${serviceRoleKey}`,
        },
        body: JSON.stringify(body),
      },
    );
    const text = await res.text();
    let parsed: unknown = null;
    try {
      parsed = text ? JSON.parse(text) : null;
    } catch {
      parsed = { error: text.slice(0, 300) };
    }
    return {
      status: res.status,
      body:
        parsed && typeof parsed === "object"
          ? Object.fromEntries(Object.entries(parsed))
          : {},
    };
  };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...SEND_AS_CORS, "Content-Type": "application/json" },
  });
}
