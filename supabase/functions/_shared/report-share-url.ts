// The public address of a shared report table, dashboard or meeting summary: the one place
// edge code builds it.

/** The public URL of a table, dashboard or meeting-summary share token. */
export function reportShareUrl(
  targetType: "table" | "dashboard" | "summary",
  token: string,
): string {
  return `https://aios.co.il/shared/${targetType}/${token}`;
}
