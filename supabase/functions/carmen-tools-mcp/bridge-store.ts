import type { DbClient } from "../_shared/supabase-clients.ts";
import {
  BRIDGE_KINDS,
  BRIDGE_PARTIES,
  type BridgeKind,
  type BridgeContext,
  type BridgeMessage,
  type BridgeParty,
  type BridgeSendResult,
} from "./bridge-schema.ts";

/** Minimal RPC surface for bridge tests. Production code uses {@link DbClient}. */
export type BridgeRpcClient = {
  rpc: (
    fn: string,
    args: Record<string, unknown>,
  ) => PromiseLike<{ data: unknown; error: { message: string } | null }>;
};

/** Calls the service-role bridge_send SQL RPC scoped to the trusted tenant and user. */
export async function rpcBridgeSend(
  db: DbClient | BridgeRpcClient,
  ctx: BridgeContext,
  input: {
    sender: BridgeParty;
    recipient: BridgeParty;
    body: string;
    replyTo: string | null;
    kind: BridgeKind;
  },
): Promise<BridgeSendResult> {
  const { data, error } = await (db as BridgeRpcClient).rpc("bridge_send", {
    p_tenant_id: ctx.tenantId,
    p_user_id: ctx.userId,
    p_sender: input.sender,
    p_recipient: input.recipient,
    p_body: input.body,
    p_reply_to: input.replyTo,
    p_kind: input.kind,
  });
  if (error) {
    throw new Error(`bridge_send failed: ${error.message}`);
  }
  const row = (data ?? {}) as Record<string, unknown>;
  return {
    sent: true,
    id: String(row.id ?? ""),
    to: input.recipient,
    kind: input.kind,
  };
}

/** Calls the service-role bridge_poll SQL RPC, which returns and marks read one inbox. */
export async function rpcBridgePoll(
  db: DbClient | BridgeRpcClient,
  ctx: BridgeContext,
  inbox: BridgeParty,
  limit: number,
): Promise<Array<BridgeMessage>> {
  const { data, error } = await (db as BridgeRpcClient).rpc("bridge_poll", {
    p_tenant_id: ctx.tenantId,
    p_user_id: ctx.userId,
    p_inbox: inbox,
    p_limit: limit,
  });
  if (error) {
    throw new Error(`bridge_poll failed: ${error.message}`);
  }
  if (!Array.isArray(data)) {
    throw new Error("bridge_poll returned no list");
  }
  const messages: Array<BridgeMessage> = [];
  for (const row of data) {
    const r = (row ?? {}) as Record<string, unknown>;
    if (BRIDGE_PARTIES.includes(r.from as BridgeParty)) {
      messages.push({
        id: String(r.id ?? ""),
        from: r.from as BridgeParty,
        kind: BRIDGE_KINDS.includes(r.kind as BridgeKind)
          ? (r.kind as BridgeKind)
          : "message",
        body: String(r.body ?? ""),
        reply_to: typeof r.reply_to === "string" ? r.reply_to : null,
        created_at: String(r.created_at ?? ""),
      });
    }
  }
  return messages;
}
