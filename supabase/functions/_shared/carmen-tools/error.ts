/** Read message-bearing thrown values, retaining plain PostgREST errors. */
export function thrownMessage(error: unknown): unknown {
  return error !== null && typeof error === "object" && "message" in error
    ? error.message
    : undefined;
}
