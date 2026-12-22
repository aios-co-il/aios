/** The date bounds used by the selected monthly report. */
export function monthBounds(month: string): {
  startDate: string;
  endDate: string;
} {
  const start = new Date(`${month}T12:00:00`);
  start.setDate(1);
  const end = new Date(start);
  end.setMonth(end.getMonth() + 1);
  end.setDate(0);
  /** Keep the existing date-only serialization used by the report request. */
  function iso(d: Date) {
    return d.toISOString().split("T")[0];
  }
  // Search Console has no data for the future; never ask beyond yesterday.
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  return {
    startDate: iso(start),
    endDate: iso(end > yesterday ? yesterday : end),
  };
}
