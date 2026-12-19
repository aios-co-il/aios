import { isRecord } from "../../../supabase/functions/_shared/is-record";

/** Read a finite numeric snapshot metric without changing its existing coercions. */
export function getNum(
  obj: Record<string, unknown>,
  ...keys: Array<string>
): number | undefined {
  for (const k of keys) {
    const v = obj[k];
    if (typeof v === "number" && Number.isFinite(v)) {
      return v;
    }
    if (
      typeof v === "string" &&
      v.trim() !== "" &&
      Number.isFinite(Number(v))
    ) {
      return Number(v);
    }
  }
  return undefined;
}

/** Read one keyword row for the monthly share snapshot. */
export function normalizeKeywordRow(raw: unknown): SeoShareKeyword | null {
  const kw = isRecord(raw) ? raw : {};
  const keyword = String(kw.keyword || "").trim();
  if (!keyword) {
    return null;
  }
  const positionRaw = kw.position ?? kw.best_position;
  const position =
    typeof positionRaw === "number" && Number.isFinite(positionRaw)
      ? positionRaw
      : null;
  const volumeRaw = kw.volume ?? kw.search_volume;
  const volume =
    typeof volumeRaw === "number" && Number.isFinite(volumeRaw)
      ? volumeRaw
      : null;
  const prevRaw = kw.position_prev_month;
  const prevPosition =
    typeof prevRaw === "number" && Number.isFinite(prevRaw) ? prevRaw : null;
  const url = String(kw.url || kw.best_position_url || "").trim() || undefined;
  return { keyword, position, volume, prevPosition, url };
}

export type SeoShareKeyword = {
  keyword: string;
  position: number | null;
  volume?: number | null;
  prevPosition?: number | null;
  url?: string;
  /** Search Console figures for the report month. */
  clicks?: number | null;
  impressions?: number | null;
  /** Same keyword at the start of the campaign, for the "since we started" column. */
  baseClicks?: number | null;
  baseImpressions?: number | null;
  basePosition?: number | null;
};
