// The loop guard's key for a run in the automation chain.

/** The fields of a trigger-automation request the loop guard reads. */
type LoopKeyRequest = {
  trigger_type?: unknown;
  automationId?: unknown;
  data?: { new_status?: unknown } | null;
};

/**
 * The key a run adds to the execution chain. A status-change run includes the
 * status it moved to, so a flow that moves a lead on to another status is not
 * mistaken for a loop, while a move back to a status already in the chain is.
 */
export function automationLoopKey(
  request: LoopKeyRequest,
  entityKey: string,
): string {
  const base = `${request.trigger_type || request.automationId}:${entityKey}`;
  const newStatus = request.data?.new_status;
  return typeof newStatus === "string" && newStatus
    ? `${base}:${newStatus}`
    : base;
}
