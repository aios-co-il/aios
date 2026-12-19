/** Search Analytics query defaults shared by each pagination request. */
export function searchAnalyticsBody(start: string, end: string) {
  return {
    startDate: start,
    endDate: end,
    dimensions: ["query"],
    rowLimit: 1000,
    dataState: "final",
  };
}
