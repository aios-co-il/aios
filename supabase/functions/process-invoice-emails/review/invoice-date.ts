/**
 * The invoice date from the email's Date header, and its month; when the
 * header cannot be read, no date and the current month.
 */
export function invoiceDateAndMonth(date: string): {
  invoiceDate: string | null;
  invoiceMonth: string;
} {
  let invoiceDate: string | null = null;
  try {
    const d = new Date(date);
    if (!isNaN(d.getTime())) {
      invoiceDate = d.toISOString().split("T")[0];
    }
  } catch {
    // Keep the date unset and use the current-month fallback below.
  }

  const invoiceMonth = invoiceDate
    ? invoiceDate.substring(0, 7)
    : new Date().toISOString().substring(0, 7);
  return { invoiceDate, invoiceMonth };
}
