/** A number in Hebrew locale grouping. */
export function formatNumber(num: number): string {
  return new Intl.NumberFormat("he-IL").format(num);
}
