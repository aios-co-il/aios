import { linkHost } from "./domain.ts";

// SerpAPI (legacy provider) Google search and reading its answer.

/** SerpAPI answer fields that mark a SERP feature, in report order. */
const FEATURES: Array<[string, string]> = [
  ["answer_box", "answer_box"],
  ["knowledge_graph", "knowledge_graph"],
  ["local_results", "local_pack"],
  ["shopping_results", "shopping"],
  ["related_questions", "people_also_ask"],
  ["inline_videos", "videos"],
  ["inline_images", "images"],
];

/** The search.json URL for one keyword (100 results). */
export function serpApiSearchUrl(
  keyword: string,
  country: string,
  language: string,
  device: string,
  apiKey: string,
): string {
  const searchParams = new URLSearchParams({
    engine: "google",
    q: keyword,
    google_domain: country === "il" ? "google.co.il" : "google.com",
    gl: country,
    hl: language,
    device: device === "mobile" ? "mobile" : "desktop",
    num: "100",
    api_key: apiKey,
  });
  return `https://serpapi.com/search.json?${searchParams}`;
}

/** The 1-based rank of the first organic link on `normalizedDomain`. */
export function serpApiMatch(
  organic: Array<any>,
  normalizedDomain: string,
): { position: number | null; foundUrl: string | null } {
  for (let i = 0; i < organic.length; i++) {
    if (linkHost(organic[i].link)?.includes(normalizedDomain)) {
      return { position: i + 1, foundUrl: organic[i].link };
    }
  }
  return { position: null, foundUrl: null };
}

/** SERP features present; `bulk` checks only the first four kinds. */
export function serpApiFeatures(searchData: any, bulk: boolean): Array<string> {
  const checked = bulk ? FEATURES.slice(0, 4) : FEATURES;
  return checked.filter(([field]) => searchData[field]).map(([, name]) => name);
}
