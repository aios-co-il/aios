const SESSION_RE = /^session_[A-Za-z0-9]+$/;
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Builds the agent prompt ending with the required handoff reply footer. */
export function buildHandoffPrompt(task: string, handoffId: string): string {
  return (
    `${task}\n\n---\n` +
    `handoff_id: ${handoffId}\n` +
    `when you finish or need an answer, call reply_to_claude_thread(handoff_id, text)`
  );
}

/** Derives a short display name from the task text when `name` is omitted. */
export function defaultAgentName(task: string): string {
  const firstLine = task.split(/\r?\n/, 1)[0].trim();
  const clipped = firstLine.slice(0, 60) || "task";
  return `Cursor · ${clipped}`;
}

/** Reads and trims a required string argument. */
export function readRequiredString(
  value: unknown,
  field: string,
  maxLen: number,
): string {
  if (typeof value !== "string" || !value.trim()) {
    throw new Error(`${field} is required`);
  }
  return value.trim().slice(0, maxLen);
}

/** Reads and trims an optional string argument. */
export function readOptionalString(value: unknown, maxLen: number): string {
  if (typeof value !== "string") {
    return "";
  }
  return value.trim().slice(0, maxLen);
}

/** Reads and validates a required reply_session argument. */
export function readReplySession(value: unknown): string {
  const session = readRequiredString(value, "reply_session", 120);
  if (!SESSION_RE.test(session)) {
    throw new Error("reply_session must match ^session_[A-Za-z0-9]+$");
  }
  return session;
}

/** Reads and validates a required UUID argument. */
export function readUuid(value: unknown, field: string): string {
  const raw = readRequiredString(value, field, 64);
  if (!UUID_RE.test(raw)) {
    throw new Error(`${field} must be a valid UUID`);
  }
  return raw;
}
