/** Provider identifiers are persisted as text; empty responses have no identifier. */
export function providerMessageId(
  value: unknown,
  key: string,
): string | undefined {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return undefined;
  }
  const id: unknown = Reflect.get(value, key);
  return id ? String(id) : undefined;
}
