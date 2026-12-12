import { json } from "../responses.ts";
import { linkDomain, normalizeDomain } from "../serp/domain.ts";
import {
  serpApiFeatures,
  serpApiMatch,
  serpApiSearchUrl,
} from "../serp/serpapi.ts";

/** action "search" through SerpAPI: the domain's rank for one keyword. */
export async function searchWithSerpApi(
  keyword: string,
  domain: string,
  country: string,
  language: string,
  device: string,
  apiKey: string,
): Promise<Response> {
  const searchResponse = await fetch(
    serpApiSearchUrl(keyword, country, language, device, apiKey),
  );
  if (!searchResponse.ok) {
    const errorData = await searchResponse.json();
    return json({ error: errorData.error }, 400);
  }

  const searchData = await searchResponse.json();
  const organicResults = searchData.organic_results || [];
  const { position, foundUrl } = serpApiMatch(
    organicResults,
    normalizeDomain(domain),
  );
  const competitors = organicResults
    .slice(0, 10)
    .map((result: any, index: number) => ({
      position: index + 1,
      domain: linkDomain(result.link),
      url: result.link,
      title: result.title,
    }));

  return json({
    success: true,
    keyword,
    position,
    found_url: foundUrl,
    serp_features: serpApiFeatures(searchData, false),
    competitors,
    total_results: searchData.search_information?.total_results,
  });
}
