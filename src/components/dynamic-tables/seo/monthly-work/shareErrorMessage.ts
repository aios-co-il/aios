/** Toast text for a failed share; points at the missing migration when relevant. */
export function shareErrorMessage(err: unknown, fallback: string): string {
  const e = err as { message?: unknown; code?: unknown } | null;
  const msg = String(e?.message || "");
  if (
    msg.includes("seo_monthly_shares") ||
    msg.includes("schema cache") ||
    e?.code === "42P01"
  ) {
    return "טבלת השיתוף עדיין לא קיימת בפרודקשן — צריך להריץ את המיגרציה seo_monthly_shares";
  }
  return msg || fallback;
}

/** PDF file name from the client name and month label. */
export function monthlyPdfFilename(clientName: string, monthLabel: string) {
  const safeName = `${clientName}-${monthLabel}`
    .replace(/[^\w֐-׿-]+/g, "-")
    .slice(0, 60);
  return `seo-${safeName}.pdf`;
}
