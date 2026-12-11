/** A copy of the row without the given columns, for older database schemas. */
export function omitColumns<T extends object, K extends keyof T>(
  row: T,
  columns: Array<K>,
): Omit<T, K> {
  return Object.fromEntries(
    Object.entries(row).filter(([key]) => !columns.includes(key as K)),
  ) as Omit<T, K>;
}
