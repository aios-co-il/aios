/** Runs the worker over the items with at most `limit` running at once. */
export async function runWithConcurrency<T>(
  items: Array<T>,
  limit: number,
  worker: (item: T, idx: number) => Promise<void>,
) {
  let i = 0;
  const runners = Array.from(
    { length: Math.min(limit, items.length) },
    async () => {
      while (i < items.length) {
        const idx = i++;
        await worker(items[idx], idx);
      }
    },
  );
  await Promise.all(runners);
}
