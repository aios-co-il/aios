import { z } from "zod";

/** Read a finite numeric snapshot metric without changing its existing coercions. */
export function getNum(
  obj: Record<string, unknown>,
  ...keys: Array<string>
): number | undefined {
  for (const key of keys) {
    const parsed = numericMetricSchema.safeParse(obj[key]);
    if (parsed.success) {
      return parsed.data;
    }
  }
  return undefined;
}

/** Read one keyword row for the monthly share snapshot. */
export function normalizeKeywordRow(raw: unknown): SeoShareKeyword | null {
  return keywordRowSchema.parse(raw);
}

const finiteMetricSchema = z.number().finite().nullable().catch(null);

const numericMetricSchema = z.union([
  z.number().finite(),
  z.string().trim().min(1).transform(Number).pipe(z.number().finite()),
]);

const keywordRowSchema = z
  .object({
    keyword: z.unknown(),
    position: z.unknown(),
    best_position: z.unknown(),
    volume: z.unknown(),
    search_volume: z.unknown(),
    position_prev_month: z.unknown(),
    url: z.unknown(),
    best_position_url: z.unknown(),
  })
  .transform((row): SeoShareKeyword | null => {
    const keyword = String(row.keyword || "").trim();
    if (!keyword) {
      return null;
    }

    return {
      keyword,
      position: finiteMetricSchema.parse(row.position ?? row.best_position),
      volume: finiteMetricSchema.parse(row.volume ?? row.search_volume),
      prevPosition: finiteMetricSchema.parse(row.position_prev_month),
      url: String(row.url || row.best_position_url || "").trim() || undefined,
    };
  })
  .catch(null);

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
