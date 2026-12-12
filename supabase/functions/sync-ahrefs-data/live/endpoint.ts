import type { AhrefsConfig } from "../config.ts";

// Site Explorer endpoints (available on standard plans); each needs a date.

/** The hostname of a domain or full URL, as Ahrefs expects the target. */
export function normalizeTarget(raw: string): string {
  try {
    if (raw.startsWith("http://") || raw.startsWith("https://")) {
      return new URL(raw).hostname;
    }
  } catch {
    // ignore
  }
  return raw.replace(/^https?:\/\//, "").split("/")[0];
}

const SELECT: Record<string, Array<string>> = {
  organic_traffic: [
    "keyword",
    "volume",
    "keyword_difficulty",
    "cpc",
    "traffic",
    "traffic_percentage",
    "position",
    "url",
    "serp_features",
  ],
  backlinks: [
    "url_from",
    "url_to",
    "anchor",
    "domain_rating_source",
    "url_rating_source",
    "traffic",
    "first_seen",
    "last_seen",
    "nofollow",
    "is_dofollow",
  ],
  referring_domains: [
    "domain",
    "domain_rating",
    "backlinks",
    "first_seen",
    "last_seen",
    "linked_domains",
  ],
  site_explorer: [
    "domain_rating",
    "ahrefs_rank",
    "organic_traffic",
    "organic_keywords",
    "backlinks",
    "referring_domains",
    "organic_value",
  ],
};

const PATH: Record<string, string> = {
  organic_traffic: "organic-keywords",
  backlinks: "all-backlinks",
  referring_domains: "refdomains",
};

/** The API URL and the fields its rows carry; unknown types get the overview. */
export function ahrefsRequest(
  config: AhrefsConfig,
  target: string,
  date: string,
): { apiUrl: string; selectFields: Array<string> } {
  const kind = Object.hasOwn(PATH, config.dataType)
    ? config.dataType
    : "site_explorer";
  const base = `https://api.ahrefs.com/v3/site-explorer/${PATH[kind] ?? "metrics"}?target=${encodeURIComponent(target)}&date=${encodeURIComponent(date)}`;
  const limit = `&limit=${config.limit || 1000}`;
  const fields = SELECT[kind];
  const apiUrl =
    kind === "site_explorer"
      ? `${base}&protocol=both&mode=subdomains&output=json&volume_mode=monthly`
      : kind === "organic_traffic"
        ? `${base}&country=${config.country || "il"}&protocol=both&mode=subdomains&output=json${limit}&select=${fields.join(",")}`
        : `${base}&protocol=both&mode=subdomains&output=json${limit}&select=${fields.join(",")}`;
  return { apiUrl, selectFields: [...fields] };
}
