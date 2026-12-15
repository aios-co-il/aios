/** Copy of the list with the item at idx replaced. */
export function replaceAt<T>(items: Array<T>, idx: number, item: T): Array<T> {
  const next = [...items];
  next[idx] = item;
  return next;
}

/** Copy of the list without the item that has this id. */
export function removeById<T extends { id: string }>(
  items: Array<T>,
  id: string,
): Array<T> {
  return items.filter((x) => x.id !== id);
}

/** The URL when it is a valid http(s) address, else null. */
export function toExternalUrl(value: string): string | null {
  try {
    const url = new URL(value.trim());
    return url.protocol === "http:" || url.protocol === "https:"
      ? url.toString()
      : null;
  } catch {
    return null;
  }
}
