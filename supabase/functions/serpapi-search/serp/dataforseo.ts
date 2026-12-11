// DataForSEO "live advanced" Google organic search and reading its answer.

/** The SERP feature names single searches report, by DataForSEO item type. */
const SEARCH_FEATURES = new Map([
  ["featured_snippet", "featured_snippet"],
  ["knowledge_graph", "knowledge_graph"],
  ["local_pack", "local_pack"],
  ["shopping", "shopping"],
  ["people_also_ask", "people_also_ask"],
  ["video", "videos"],
  ["images", "images"],
]);

/** Bulk checks record only the first four features. */
const BULK_FEATURES = new Map([...SEARCH_FEATURES].slice(0, 4));

/** POSTs one keyword (depth 100) to DataForSEO's live advanced SERP. */
export function dataForSeoLive(
  base64Token: string | null,
  keyword: string,
  locationCode: number,
  languageCode: string,
  device: string | undefined,
): Promise<Response> {
  return fetch(
    "https://api.dataforseo.com/v3/serp/google/organic/live/advanced",
    {
      method: "POST",
      headers: {
        Authorization: `Basic ${base64Token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify([
        {
          keyword,
          location_code: locationCode,
          language_code: languageCode,
          device: device === "mobile" ? "mobile" : "desktop",
          depth: 100,
        },
      ]),
    },
  );
}

/** The result items of a DataForSEO answer and its organic ones. */
export function dataForSeoItems(searchData: any): {
  items: Array<any>;
  organic: Array<any>;
} {
  const items = searchData.tasks?.[0]?.result?.[0]?.items || [];
  return {
    items,
    organic: items.filter((item: any) => item.type === "organic"),
  };
}

/** The first organic result whose domain contains `normalizedDomain`. */
export function dataForSeoMatch(
  organic: Array<any>,
  normalizedDomain: string,
): { position: number | null; foundUrl: string | null } {
  for (const result of organic) {
    const resultDomain = result.domain?.toLowerCase() || "";
    if (resultDomain.includes(normalizedDomain)) {
      return { position: result.rank_group, foundUrl: result.url };
    }
  }
  return { position: null, foundUrl: null };
}

/** SERP features in item order; `bulk` keeps only the first four kinds. */
export function dataForSeoFeatures(
  items: Array<any>,
  bulk: boolean,
): Array<string> {
  const names = bulk ? BULK_FEATURES : SEARCH_FEATURES;
  const features: Array<string> = [];
  for (const item of items) {
    const name = names.get(item.type);
    if (name) {
      features.push(name);
    }
  }
  return features;
}
