import { serviceClient, type DbClient } from "../_shared/supabase-clients.ts";
import {
  parseBody,
  parseKind,
  parseLimit,
  parseRecipient,
  parseReplyTo,
  resolveParty,
  type BridgeContext,
  type BridgePollResult,
  type BridgeSendResult,
} from "./bridge-schema.ts";
import {
  rpcBridgePoll,
  rpcBridgeSend,
  type BridgeRpcClient,
} from "./bridge-store.ts";

export { BRIDGE_TOOLS } from "./bridge-tools.ts";

const MAX_TEXT = 60_000;

/** Returns true when `name` is handled locally by the bridge module. */
export function isBridgeTool(name: string): boolean {
  return name === "bridge_send" || name === "bridge_poll";
}

/** The tool's result as the text an MCP client receives, using the service client. */
export async function bridgeText(
  ctx: BridgeContext,
  name: string,
  args: Record<string, unknown>,
): Promise<string> {
  const result = await executeBridgeTool(serviceClient(), ctx, name, args);
  return JSON.stringify(result).slice(0, MAX_TEXT);
}

/**
 * Runs one bridge tool. The sender and inbox come only from the trusted caller label,
 * and tenant and user only from ctx, never from the arguments.
 */
export async function executeBridgeTool(
  db: DbClient | BridgeRpcClient,
  ctx: BridgeContext,
  name: string,
  args: Record<string, unknown>,
): Promise<BridgeSendResult | BridgePollResult> {
  const me = resolveParty(ctx.caller);
  if (name === "bridge_send") {
    return await rpcBridgeSend(db, ctx, {
      sender: me,
      recipient: parseRecipient(args.to, me),
      body: parseBody(args.body),
      replyTo: parseReplyTo(args.reply_to),
      kind: parseKind(args.kind),
    });
  }
  if (name === "bridge_poll") {
    const messages = await rpcBridgePoll(db, ctx, me, parseLimit(args.limit));
    return { inbox: me, messages, count: messages.length };
  }
  throw new Error(`Unknown bridge tool: ${name}`);
}
