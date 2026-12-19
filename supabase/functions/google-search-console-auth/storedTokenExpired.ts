/** The existing proactive refresh rule, accepting stored string or numeric dates. */
export function storedTokenExpired(value: unknown) {
  return (
    (typeof value === "string" || typeof value === "number") &&
    !!value &&
    new Date(value) < new Date()
  );
}
