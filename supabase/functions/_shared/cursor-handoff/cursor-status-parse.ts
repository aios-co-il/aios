/** Plain JSON object from a Cursor Cloud Agents API response. */
export type RawCursorRecord = Record<string, unknown>;

/** Picks the most recent run by createdAt timestamp when present, otherwise the first item. */
export function pickLatestRun(runs: Array<RawCursorRecord>): RawCursorRecord {
  let latest = runs[0];
  let latestTime = timestampMs(latest.createdAt ?? latest.created_at);
  for (let i = 1; i < runs.length; i++) {
    const candidateTime = timestampMs(runs[i].createdAt ?? runs[i].created_at);
    if (candidateTime > latestTime) {
      latest = runs[i];
      latestTime = candidateTime;
    }
  }
  return latest;
}

/** Extracts an array of run records from either a top-level array or `{ runs/items/data }`. */
export function extractRunsList(value: unknown): Array<RawCursorRecord> {
  if (Array.isArray(value)) {
    return value.filter(isRecord);
  }
  if (!isRecord(value)) {
    return [];
  }
  for (const key of ["runs", "items", "data"]) {
    if (Array.isArray(value[key])) {
      return value[key].filter(isRecord);
    }
  }
  return [];
}

/** Parses JSON safely without throwing. */
export function parseJson(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

/** Reads a nested string property like `record.target.prUrl`. */
export function nestedString(
  record: RawCursorRecord | null | undefined,
  key: string,
  childKey: string,
): string | null {
  return record && isRecord(record[key])
    ? firstString(record[key][childKey])
    : null;
}

/** Returns the first non-empty trimmed string among the provided values. */
export function firstString(...values: Array<unknown>): string | null {
  for (const value of values) {
    if (typeof value === "string" && value.trim()) {
      return value.trim();
    }
  }
  return null;
}

/** Type guard for non-null plain JSON objects. */
export function isRecord(value: unknown): value is RawCursorRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Parses an ISO date or epoch timestamp into milliseconds, or -1 if absent. */
function timestampMs(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === "string" && value.trim()) {
    const ms = Date.parse(value);
    return Number.isNaN(ms) ? -1 : ms;
  }
  return -1;
}
