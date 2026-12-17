/** Optional WhatsApp flow trace on service-role sends to send-manus-wa-message. */
export function waSendHeaders(
  serviceRoleKey: string,
  body: Record<string, unknown>,
): Record<string, string> {
  const traceId =
    typeof body.waTraceId === "string"
      ? body.waTraceId.trim().slice(0, 64)
      : "";
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${serviceRoleKey}`,
  };
  if (traceId) {
    headers["X-Wa-Trace-Id"] = traceId;
  }
  return headers;
}
