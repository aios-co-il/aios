export const BRIDGE_PARTIES = ["claude", "grok"] as const;
export type BridgeParty = (typeof BRIDGE_PARTIES)[number];

export const MAX_BODY_CHARS = 4000;

export type BridgeContext = {
  tenantId: string;
  userId: string;
  caller: string;
};

export type BridgeMessage = {
  id: string;
  from: BridgeParty;
  body: string;
  reply_to: string | null;
  created_at: string;
};

export type BridgeSendResult = { sent: true; id: string; to: BridgeParty };
export type BridgePollResult = {
  inbox: BridgeParty;
  messages: Array<BridgeMessage>;
  count: number;
};

export type BridgeToolDefinition = {
  name: "bridge_send" | "bridge_poll";
  description: string;
  inputSchema: Record<string, unknown>;
};

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The calling side, from the trusted `?agent=` label of the MCP URL: grok or cursor labels are Grok Bot, the rest is Claude. */
export function resolveParty(caller: string): BridgeParty {
  const label = caller.trim().toLowerCase();
  return label.includes("grok") || label.includes("cursor") ? "grok" : "claude";
}

/** The other side of the conversation. */
export function otherParty(party: BridgeParty): BridgeParty {
  return party === "claude" ? "grok" : "claude";
}

/** Validates an optional party argument. */
export function parseOptionalParty(
  value: unknown,
  field: string,
): BridgeParty | undefined {
  if (value === undefined || value === null || value === "") {
    return undefined;
  }
  if (value !== "claude" && value !== "grok") {
    throw new Error(`bridge: ${field} must be claude or grok`);
  }
  return value;
}

/** Validates the message body against the DB check. */
export function parseBody(value: unknown): string {
  const body = typeof value === "string" ? value.trim() : "";
  if (body.length < 1 || body.length > MAX_BODY_CHARS) {
    throw new Error(`bridge_send: body must be 1-${MAX_BODY_CHARS} characters`);
  }
  return body;
}

/** Validates an optional reply_to message id. */
export function parseReplyTo(value: unknown): string | null {
  if (value === undefined || value === null || value === "") {
    return null;
  }
  if (typeof value !== "string" || !UUID_PATTERN.test(value)) {
    throw new Error("bridge_send: reply_to must be a message id");
  }
  return value;
}

/** Validates the poll batch size. */
export function parseLimit(value: unknown): number {
  const n = typeof value === "number" ? Math.floor(value) : 20;
  return Math.min(50, Math.max(1, Number.isFinite(n) ? n : 20));
}
