/** A copy of `items` with the entry at `index` moved by `offset`; out of range changes nothing. */
export function moveItem<T>(
  items: ReadonlyArray<T>,
  index: number,
  offset: number,
): Array<T> {
  const target = index + offset;
  if (target < 0 || target >= items.length) {
    return [...items];
  }
  const next = [...items];
  const [moved] = next.splice(index, 1);
  next.splice(target, 0, moved as T);
  return next;
}
