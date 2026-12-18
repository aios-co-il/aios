// A custom date range on a Make Google Ads module.

/** Sets CUSTOM and every start/end field variant the module reads, as DD/MM/YYYY. */
export function setCustomDates(
  mapper: any,
  startDate: string,
  endDate: string,
) {
  const formattedStart = formatForMake(startDate);
  const formattedEnd = formatForMake(endDate);

  mapper.dateRangeType = "CUSTOM";
  mapper.startDate = formattedStart;
  mapper.endDate = formattedEnd;
  mapper.start_date = formattedStart;
  mapper.end_date = formattedEnd;
  mapper.dateFrom = formattedStart;
  mapper.dateTo = formattedEnd;
}

/** DD/MM/YYYY in the runtime's time zone, as the module expects. */
function formatForMake(dateStr: string): string {
  const d = new Date(dateStr);
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}
