import { getArray, getText } from "../_shared/provider-json.ts";
import type { CdrRow } from "./cdr-row.ts";
// Maskyoo's cdr_query: the tenant's calls of the last N days, newest first,
// at most 1000.

/** The tenant's active Maskyoo settings row (the columns this function reads). */
export interface MaskyooSettings {
  base_url: string;
  api_token: string;
}

/** Maskyoo's answer: whether the request succeeded, and its parsed body. */
export interface CdrAnswer {
  ok: boolean;
  data: unknown;
}

/** Asks Maskyoo for the CDR rows of the last `days` days. */
export async function queryCdr(
  settings: MaskyooSettings,
  days: unknown,
): Promise<CdrAnswer> {
  const sql = `SELECT id, start_call, end_call, call_duration, cdr_ani, cdr_ddi, onetouch, user_phone, user_name, cdr_uniqueid, call_status FROM webserviceview WHERE start_call >= DATE_SUB(NOW(), INTERVAL ${Number(days)} DAY) ORDER BY start_call DESC LIMIT 1000`;
  const baseUrl = settings.base_url.replace(/\/$/, "");
  const params = new URLSearchParams({
    service: "cdr_query",
    sql,
    format: "json",
  });
  const res = await fetch(`${baseUrl}/api/?${params.toString()}`, {
    headers: { Authorization: `Bearer ${settings.api_token}` },
  });
  const body = await res.text();
  let data: unknown = {};
  try {
    data = JSON.parse(body);
  } catch {
    data = { raw: body };
  }
  return { ok: res.ok, data };
}

/** Numeric provider phone values use the same text contract as string phones. */
export function cdrRows(value: unknown): Array<CdrRow> {
  return getArray(value, "result").map((row) => ({
    cdr_uniqueid: getText(row, "cdr_uniqueid"),
    cdr_ani: getText(row, "cdr_ani"),
    cdr_ddi: getText(row, "cdr_ddi"),
    call_duration: getText(row, "call_duration"),
    call_status: getText(row, "call_status"),
    user_name: getText(row, "user_name"),
    user_phone: getText(row, "user_phone"),
  }));
}
