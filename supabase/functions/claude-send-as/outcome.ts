/** What a sender function answered, as the outcome of a claude_send_as send. */

export type FunctionResult = { status: number; body: Record<string, unknown> };

export type SendOutcome = {
  status: "sent" | "failed" | "unknown";
  providerMessageId: string | null;
  error: string | null;
};

/** A sender function's answer as an outcome. */
export function readResult(result: FunctionResult): SendOutcome {
  const id = result.body.messageId ?? result.body.idMessage ?? null;
  if (result.status === 202) {
    return {
      status: "unknown",
      providerMessageId: null,
      error: String(result.body.error ?? "the line did not confirm the send"),
    };
  }
  if (
    result.status >= 200 &&
    result.status < 300 &&
    result.body.success !== false
  ) {
    return {
      status: "sent",
      providerMessageId: id === null ? null : String(id),
      error: null,
    };
  }
  return failed(
    String(result.body.error ?? `sender answered ${result.status}`),
  );
}

/** A sender that never answered may have sent the message, so it is not repeated. */
export function unanswered(error: unknown): SendOutcome {
  return {
    status: "unknown",
    providerMessageId: null,
    error: error instanceof Error ? error.message : String(error),
  };
}

/** A send that did not go out, and why. */
export function failed(error: string): SendOutcome {
  return { status: "failed", providerMessageId: null, error };
}
