/** The error's message, or the fallback when it is not an Error. */
export function message(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}
