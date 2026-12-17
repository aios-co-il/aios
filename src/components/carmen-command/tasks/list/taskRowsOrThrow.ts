type ReadError = { code?: string; message?: string };

/** Preserve failed reads as query errors; cron permission failures hide only system jobs. */
export async function taskRowsOrThrow<T>(
  query: PromiseLike<{ data: Array<T> | null; error: ReadError | null }>,
  cron = false,
): Promise<Array<T>> {
  const { data, error } = await query;
  if (error) {
    if (cron && deniedCronAccess(error)) {
      return [];
    }
    throw error;
  }
  return data ?? [];
}

/** Only denied system-job access means this source is hidden from the caller. */
function deniedCronAccess(error: ReadError): boolean {
  return (
    error.code === "42501" ||
    (error.code === "P0001" && /permission denied/i.test(error.message ?? ""))
  );
}
