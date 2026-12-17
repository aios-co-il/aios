import type { Json } from "../../_shared/database.types.ts";
/** The rows of an Ahrefs answer: its list, the overview metrics as one row, or the answer itself. */
export function apiRecords(value: Json): Array<Json> {
  const apiData =
    value && typeof value === "object" && !Array.isArray(value) ? value : {};
  if (Array.isArray(apiData.keywords)) {
    return apiData.keywords;
  }
  if (Array.isArray(apiData.backlinks)) {
    return apiData.backlinks;
  }
  if (Array.isArray(apiData.refdomains)) {
    return apiData.refdomains;
  }
  if (
    apiData.metrics &&
    typeof apiData.metrics === "object" &&
    !Array.isArray(apiData.metrics)
  ) {
    const m = apiData.metrics;
    return [
      {
        domain_rating: m.domain_rating,
        ahrefs_rank: m.ahrefs_rank,
        organic_traffic: m.org_traffic ?? m.organic_traffic,
        organic_keywords: m.org_keywords ?? m.organic_keywords,
        backlinks: m.backlinks,
        referring_domains: m.refdomains ?? m.referring_domains,
        organic_value: m.org_cost ?? m.organic_value,
      },
    ];
  }
  return [value];
}
