import type { SearchCredentials } from "../credentials.ts";
import { languageCodeOf, locationCodeOf } from "../request.ts";
import { json } from "../responses.ts";
import {
  dataForSeoFeatures,
  dataForSeoItems,
  dataForSeoLive,
  dataForSeoMatch,
} from "../serp/dataforseo.ts";
import { normalizeDomain } from "../serp/domain.ts";
import { searchWithSerpApi } from "./search-serpapi.ts";

/** One keyword search as the caller asked it. */
export type SearchInput = {
  keyword: string;
  domain: string;
  country?: string;
  language?: string;
  device?: string;
};

/** action "search": the domain's rank, SERP features and top 10 for one keyword. */
export async function searchKeyword(
  input: SearchInput,
  creds: SearchCredentials,
): Promise<Response> {
  const {
    keyword,
    domain,
    country = "il",
    language = "he",
    device = "desktop",
  } = input;
  if (creds.usingSerpApi && creds.serpApiKey) {
    return await searchWithSerpApi(
      keyword,
      domain,
      country,
      language,
      device,
      creds.serpApiKey,
    );
  }

  const searchResponse = await dataForSeoLive(
    creds.base64Token,
    keyword,
    locationCodeOf(country),
    languageCodeOf(language),
    device,
  );
  if (!searchResponse.ok) {
    const errorData = await searchResponse.json();
    return json({ error: errorData.status_message || "Search failed" }, 400);
  }
  const searchData = await searchResponse.json();
  if (searchData.status_code !== 20000) {
    return json({ error: searchData.status_message || "Search error" }, 400);
  }

  const { items, organic } = dataForSeoItems(searchData);
  const { position, foundUrl } = dataForSeoMatch(
    organic,
    normalizeDomain(domain),
  );
  const competitors = organic.slice(0, 10).map((result: any) => ({
    position: result.rank_group,
    domain: result.domain,
    url: result.url,
    title: result.title,
  }));

  return json({
    success: true,
    keyword,
    position,
    found_url: foundUrl,
    serp_features: [...new Set(dataForSeoFeatures(items, false))],
    competitors,
    total_results: searchData.tasks?.[0]?.result?.[0]?.se_results_count,
  });
}
