/** Read a field at the opaque provider or error boundary. */
export function getPath(value: unknown, ...keys: Array<string>): unknown {
  let current = value;

  for (const key of keys) {
    if (
      typeof current !== "object" ||
      current === null ||
      Array.isArray(current)
    ) {
      return undefined;
    }

    current = Reflect.get(current, key);
  }

  return current;
}

/** Read a provider string without coercing malformed scalar fields. */
export function getString(
  value: unknown,
  ...keys: Array<string>
): string | undefined {
  const field = getPath(value, ...keys);

  return typeof field === "string" ? field : undefined;
}
