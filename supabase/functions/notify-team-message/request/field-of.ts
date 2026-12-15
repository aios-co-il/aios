// Reads one key of a JSON value the caller sent, whatever its shape.

/** The key's value when `value` is an object or array, else undefined. */
export function fieldOf(value: unknown, key: string): unknown {
  return value && typeof value === "object"
    ? Reflect.get(value, key)
    : undefined;
}
