/**
 * Meta answers a heavy insights read (many days × many ads at daily
 * breakdown) with code 1 "An unknown error occurred" or code 2 "Service
 * temporarily unavailable" after about 30 seconds. A new table's first sync
 * asks for 120 days at once, so a large account never synced (Eco field
 * trips, 2026-11-11). The read goes in date chunks instead, and a chunk Meta
 * cannot serve is split in two until it is a week long.
 */
const CHUNK_DAYS = 30;
const MIN_SPLIT_DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;
const DEFAULT_MAX_RETRIES = 3;
const DEFAULT_BASE_DELAY_MS = 1_000;

// Code 2 = Service temporarily unavailable, code 4 = Application request limit
// reached; 17/32/613 are Meta's user/page/custom rate-limit codes.
const META_TRANSIENT_CODES = new Set([2, 4, 17, 32, 613]);

/** A date range, both ends included, as yyyy-MM-dd. */
export type DateRange = { since: string; until: string };

/** Optional retry controls for `fetchInsightsInChunks` (overridden in tests). */
export type FetchInsightsOptions = {
  sleep?: (ms: number) => Promise<void>;
  maxRetries?: number;
  baseDelayMs?: number;
};

type GraphPage<Row> = {
  data?: Array<Row>;
  error?: { message?: string; code?: number };
  paging?: { next?: string };
};

/** A Graph error the read reports, with Meta's code and HTTP status when given. */
export class GraphReadError extends Error {
  constructor(
    message: string,
    readonly code: number | undefined,
    readonly status?: number,
  ) {
    super(message);
  }
}

/** The range cut into consecutive chunks of at most `days` days. */
export function dateChunks(
  range: DateRange,
  days = CHUNK_DAYS,
): Array<DateRange> {
  const chunks: Array<DateRange> = [];
  const end = utcDay(range.until);
  for (let start = utcDay(range.since); start <= end; start += days * DAY_MS) {
    chunks.push({
      since: isoDay(start),
      until: isoDay(Math.min(start + (days - 1) * DAY_MS, end)),
    });
  }
  return chunks;
}

/** Meta's "too much at once" answers, which a smaller range can avoid. */
export function isMetaOverload(error: unknown): boolean {
  return (
    error instanceof GraphReadError && (error.code === 1 || error.code === 2)
  );
}

/** Meta rate-limit and temporary-unavailability errors worth retrying with backoff. */
export function isMetaTransient(error: unknown): boolean {
  return (
    error instanceof GraphReadError &&
    (error.status === 429 ||
      (error.code !== undefined && META_TRANSIENT_CODES.has(error.code)))
  );
}

/**
 * Every row of the range, read chunk by chunk through `firstUrl` and its
 * pages. Transient rate-limit/unavailable errors back off and retry; other
 * errors (permissions, invalid tokens) fail the read immediately.
 */
export async function fetchInsightsInChunks<Row = unknown>(
  range: DateRange,
  firstUrl: (chunk: DateRange) => string,
  options?: FetchInsightsOptions,
): Promise<Array<Row>> {
  const retry = resolveRetryOptions(options);
  const rows: Array<Row> = [];
  for (const chunk of dateChunks(range)) {
    rows.push(...(await fetchChunk<Row>(chunk, firstUrl, retry)));
  }
  return rows;
}

/** One chunk's rows; an overloaded chunk is read again as two halves. */
async function fetchChunk<Row>(
  chunk: DateRange,
  firstUrl: (chunk: DateRange) => string,
  retry: Required<FetchInsightsOptions>,
): Promise<Array<Row>> {
  try {
    return await fetchPages<Row>(firstUrl(chunk), retry);
  } catch (error) {
    const days = daysIn(chunk);
    if (!isMetaOverload(error) || days < MIN_SPLIT_DAYS * 2) {
      throw error;
    }
    const [first, second] = dateChunks(chunk, Math.ceil(days / 2));
    return [
      ...(await fetchChunk<Row>(first, firstUrl, retry)),
      ...(await fetchChunk<Row>(second, firstUrl, retry)),
    ];
  }
}

/** Every page of one read. */
async function fetchPages<Row>(
  firstUrl: string,
  retry: Required<FetchInsightsOptions>,
): Promise<Array<Row>> {
  const rows: Array<Row> = [];
  let next: string | null = firstUrl;
  while (next) {
    const page: GraphPage<Row> = await fetchPageWithBackoff<Row>(next, retry);
    rows.push(...(page.data ?? []));
    next = page.paging?.next ?? null;
  }
  return rows;
}

/** Fetches one Graph page, backing off exponentially on transient Meta errors. */
async function fetchPageWithBackoff<Row>(
  url: string,
  retry: Required<FetchInsightsOptions>,
): Promise<GraphPage<Row>> {
  for (let attempt = 0; ; attempt++) {
    try {
      const response = await fetch(url);
      const page: GraphPage<Row> = await response.json();
      if (page.error) {
        throw new GraphReadError(
          page.error.message || JSON.stringify(page.error),
          page.error.code,
          response.status,
        );
      }
      if (response.status === 429) {
        throw new GraphReadError("HTTP 429 Too Many Requests", undefined, 429);
      }
      return page;
    } catch (error) {
      if (!isMetaTransient(error) || attempt >= retry.maxRetries) {
        throw error;
      }
      await retry.sleep(retry.baseDelayMs * 2 ** attempt);
    }
  }
}

/** Fills in default backoff settings for `fetchInsightsInChunks`. */
function resolveRetryOptions(
  options?: FetchInsightsOptions,
): Required<FetchInsightsOptions> {
  return {
    sleep:
      options?.sleep ??
      ((ms: number) => new Promise((resolve) => setTimeout(resolve, ms))),
    maxRetries: options?.maxRetries ?? DEFAULT_MAX_RETRIES,
    baseDelayMs: options?.baseDelayMs ?? DEFAULT_BASE_DELAY_MS,
  };
}

/** Days in a range, both ends counted. */
function daysIn(range: DateRange): number {
  return Math.round((utcDay(range.until) - utcDay(range.since)) / DAY_MS) + 1;
}

/** Midnight UTC of a yyyy-MM-dd day. */
function utcDay(day: string): number {
  const [year, month, date] = day.split("-").map(Number);
  return Date.UTC(year, month - 1, date);
}

/** A UTC timestamp as yyyy-MM-dd. */
function isoDay(time: number): string {
  return new Date(time).toISOString().slice(0, 10);
}
