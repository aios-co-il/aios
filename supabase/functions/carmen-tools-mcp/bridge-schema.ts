export const BRIDGE_PARTIES = ["claude", "grok", "codex"] as const;
export type BridgeParty = (typeof BRIDGE_PARTIES)[number];

export const BRIDGE_KINDS = ["message", "task", "result"] as const;
export type BridgeKind = (typeof BRIDGE_KINDS)[number];

export const MAX_BODY_CHARS = 4000;

export type BridgeContext = {
  tenantId: string;
  userId: string;
  caller: string;
};

export type BridgeMessage = {
  id: string;
  from: BridgeParty;
  kind: BridgeKind;
  body: string;
  reply_to: string | null;
  created_at: string;
};

export type BridgeSendResult = {
  sent: true;
  id: string;
  to: BridgeParty;
  kind: BridgeKind;
};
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

/** The calling side, from the trusted `?agent=` label of the MCP URL: grok, cursor or codex labels are those apps, the rest is Claude. */
export function resolveParty(caller: string): BridgeParty {
  const label = caller.trim().toLowerCase();
  if (label.includes("codex")) {
    return "codex";
  }
  return label.includes("grok") || label.includes("cursor") ? "grok" : "claude";
}

/** Validates the required recipient: a party other than the sender. */
export function parseRecipient(
  value: unknown,
  sender: BridgeParty,
): BridgeParty {
  const to = parseOptionalParty(value, "to");
  if (to === undefined || to === sender) {
    throw new Error(
      `bridge_send: to must be one of the other parties: ${BRIDGE_PARTIES.filter((p) => p !== sender).join(", ")}`,
    );
  }
  return to;
}

/** Validates an optional party argument. */
export function parseOptionalParty(
  value: unknown,
  field: string,
): BridgeParty | undefined {
  if (value === undefined || value === null || value === "") {
    return undefined;
  }
  if (!BRIDGE_PARTIES.includes(value as BridgeParty)) {
    throw new Error(`bridge: ${field} must be claude, grok or codex`);
  }
  return value as BridgeParty;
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

/** Validates the optional message kind; a plain message by default. */
export function parseKind(value: unknown): BridgeKind {
  if (value === undefined || value === null || value === "") {
    return "message";
  }
  if (!BRIDGE_KINDS.includes(value as BridgeKind)) {
    throw new Error("bridge_send: kind must be message, task or result");
  }
  return value as BridgeKind;
}
