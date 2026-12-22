type ReadError = { message?: string; code?: string };
type SelectAttempt<T> = () => PromiseLike<{
  data: Array<T> | null;
  error: ReadError | null;
}>;

/** Select with a fallback for environments that don't have newer columns yet. */
export async function selectWithFallback<T>(attempts: Array<SelectAttempt<T>>) {
  let lastError: ReadError | null = null;
  for (const attempt of attempts) {
    const { data, error } = await attempt();
    if (!error) {
      return data ?? [];
    }
    lastError = error;
    // 42703 = undefined column; PGRST204/PGRST200 = schema cache misses.
    if (
      !/column|schema cache|42703|PGRST2/i.test(
        String(error.message ?? error.code),
      )
    ) {
      break;
    }
  }
  throw lastError;
}
