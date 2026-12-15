/** PostgREST returns at most this many rows per request. */
export const PAGE_SIZE = 1000;

/** One page of a read, as a Supabase query resolves it. */
type PageResult<Row> = { data: Array<Row> | null; error: unknown };

/**
 * Every row of a paged read, one PAGE_SIZE request after another, until a page
 * comes back short or `maxRows` rows were asked for. A failed page throws its error.
 */
export async function readAllPages<Row>(
  fetchPage: (from: number, to: number) => PromiseLike<PageResult<Row>>,
  maxRows = Number.POSITIVE_INFINITY,
): Promise<Array<Row>> {
  const rows: Array<Row> = [];
  for (let from = 0; from < maxRows; from += PAGE_SIZE) {
    const { data: page, error } = await fetchPage(from, from + PAGE_SIZE - 1);
    if (error) {
      throw error;
    }
    if (!page || page.length === 0) {
      break;
    }
    rows.push(...page);
    if (page.length < PAGE_SIZE) {
      break;
    }
  }
  return rows;
}
