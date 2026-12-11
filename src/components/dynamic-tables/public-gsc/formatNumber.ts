/** A whole number in Hebrew locale grouping. */
export function formatNumber(n: number): string {
  return new Intl.NumberFormat("he-IL").format(Math.round(n));
}
