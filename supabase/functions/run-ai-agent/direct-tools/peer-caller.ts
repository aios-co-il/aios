/**
 * Callers that are Carmen herself under another name. Lilo, David's Claude, reaches
 * Carmen's tools through carmen-tools-mcp with `?agent=claude`; David decided on
 * 13.12 that she runs them exactly as Carmen does, so the direct approval queue
 * (DIRECT_APPROVAL_TOOLS) does not apply to her. Each tool's own gate still does.
 */
const CARMEN_PEER_CALLERS: ReadonlySet<string> = new Set(["claude"]);

/** Turns the peer rule off without a deploy: CARMEN_MCP_PEER_DIRECT=off. */
const KILL_SWITCH = "CARMEN_MCP_PEER_DIRECT";

/** Whether this direct caller runs Carmen's tools as Carmen, without the direct queue. */
export function runsAsCarmen(
  caller: string,
  env: (name: string) => string | undefined = (name) => Deno.env.get(name),
): boolean {
  if ((env(KILL_SWITCH) ?? "").trim().toLowerCase() === "off") {
    return false;
  }

  return CARMEN_PEER_CALLERS.has(caller);
}

/** What a peer gets back for a send_message to a client card. */
export type ClientCardSendRefusal = {
  error: "client_card_send_not_direct";
  message: string;
};

/**
 * The answer to a peer's send_message to a client card. That path only works
 * through the approval queue (send-green-api-message's guard needs its proof),
 * and David decided on 13.12 that agents never use the queue for sends: he
 * approves the draft in the agent's chat, then the agent sends directly to the
 * client's group or phone, which claude-send-as checks as owner_send.
 */
export function clientCardSendRefusal(): ClientCardSendRefusal {
  return {
    error: "client_card_send_not_direct",
    message:
      'Nothing was sent or queued. Send to the client\'s WhatsApp group (contact_type: "group") or to a phone instead, after David approves the draft in your chat.',
  };
}
