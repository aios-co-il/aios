/** The error's own message, or the fallback for anything that is not an Error. */
export function errorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}
