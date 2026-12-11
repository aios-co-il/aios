/** The `message` of a thrown error or Supabase error object, if it has one. */
export function errorMessage(e: unknown): string | undefined {
  if (typeof e === "object" && e !== null && "message" in e) {
    return typeof e.message === "string" ? e.message : undefined;
  }
  return undefined;
}
