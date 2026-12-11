// The public address of a shared report table or dashboard: the one place
// edge code builds it.

/** The public URL of a table or dashboard share token. */
export function reportShareUrl(
  targetType: "table" | "dashboard",
  token: string,
): string {
  return `https://aios.co.il/shared/${targetType}/${token}`;
}
