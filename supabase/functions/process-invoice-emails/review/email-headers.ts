/** A header's value from a Gmail payload, matched without case; empty when absent. */
export function emailHeader(payload: unknown, headerName: string): string {
  const headers = readHeaders(payload);
  return (
    headers.find((h) => h.name.toLowerCase() === headerName.toLowerCase())
      ?.value || ""
  );
}

/** The address inside `Name <address>`, or the whole From value, lower-cased. */
export function senderEmail(from: string): string {
  return from.match(/<([^>]+)>/)?.[1]?.toLowerCase() || from.toLowerCase();
}

/** The payload's headers, or none when it has no header list. */
function readHeaders(
  payload: unknown,
): Array<{ name: string; value?: string }> {
  if (
    typeof payload !== "object" ||
    payload === null ||
    !("headers" in payload)
  ) {
    return [];
  }
  return Array.isArray(payload.headers) ? payload.headers : [];
}
