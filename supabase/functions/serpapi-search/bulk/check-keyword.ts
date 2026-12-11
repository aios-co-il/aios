import type { Json } from "../../_shared/database.types.ts";
import type { SearchCredentials } from "../credentials.ts";
import {
  dataForSeoFeatures,
  dataForSeoItems,
  dataForSeoLive,
  dataForSeoMatch,
} from "../serp/dataforseo.ts";
import { linkDomain } from "../serp/domain.ts";
import {
  serpApiFeatures,
  serpApiMatch,
  serpApiSearchUrl,
} from "../serp/serpapi.ts";

/** A tracked keyword as rank_tracking_keywords stores it. */
export type TrackedKeyword = {
  id: string;
  keyword: string;
  current_position: number | null;
  best_position: number | null;
  worst_position: number | null;
};

/** Where a project searches: its normalized domain and provider codes. */
export type ProjectTarget = {
  project: { country: string; language: string; device: string };
  normalizedDomain: string;
  locationCode: number;
  languageCode: string;
};

/** A keyword's rank, or the error to record (`backoff`: wait 2 s first). */
export type KeywordCheck =
  | {
      error: string;
      backoff?: boolean;
    }
  | {
      error?: undefined;
      position: number | null;
      foundUrl: string | null;
      serpFeatures: Array<string>;
      competitorsData: Array<Json>;
    };

/** Checks one tracked keyword with the tenant's provider. */
export function checkKeyword(
  kw: TrackedKeyword,
  target: ProjectTarget,
  creds: SearchCredentials,
): Promise<KeywordCheck> {
  return creds.usingSerpApi && creds.serpApiKey
    ? checkWithSerpApi(kw, target, creds.serpApiKey)
    : checkWithDataForSeo(kw, target, creds.base64Token);
}

/** SerpAPI (legacy): rank, four SERP features and the top 10 links. */
async function checkWithSerpApi(
  kw: TrackedKeyword,
  { project, normalizedDomain }: ProjectTarget,
  apiKey: string,
): Promise<KeywordCheck> {
  const searchResponse = await fetch(
    serpApiSearchUrl(
      kw.keyword,
      project.country,
      project.language,
      project.device,
      apiKey,
    ),
  );
  if (!searchResponse.ok) {
    return { error: "Search failed" };
  }
  const searchData = await searchResponse.json();
  const organicResults = searchData.organic_results || [];
  const { position, foundUrl } = serpApiMatch(organicResults, normalizedDomain);
  return {
    position,
    foundUrl,
    serpFeatures: serpApiFeatures(searchData, true),
    competitorsData: organicResults
      .slice(0, 10)
      .map((result: any, idx: number) => ({
        position: idx + 1,
        domain: linkDomain(result.link),
        url: result.link,
      })),
  };
}

/** DataForSEO: rank, four SERP features (deduplicated) and the top 10. */
async function checkWithDataForSeo(
  kw: TrackedKeyword,
  target: ProjectTarget,
  base64Token: string | null,
): Promise<KeywordCheck> {
  const searchResponse = await dataForSeoLive(
    base64Token,
    kw.keyword,
    target.locationCode,
    target.languageCode,
    target.project.device,
  );
  if (!searchResponse.ok) {
    const errorText = await searchResponse.text();
    console.error(
      `DataForSEO error for ${kw.keyword}: ${searchResponse.status} - ${errorText}`,
    );
    return {
      error: `API ${searchResponse.status}: ${errorText.substring(0, 100)}`,
      backoff: true,
    };
  }
  const searchData = await searchResponse.json();
  if (searchData.status_code !== 20000) {
    console.error(
      `DataForSEO status error for ${kw.keyword}: ${searchData.status_message}`,
    );
    return { error: searchData.status_message || "API Error" };
  }
  const { items, organic } = dataForSeoItems(searchData);
  const { position, foundUrl } = dataForSeoMatch(
    organic,
    target.normalizedDomain,
  );
  return {
    position,
    foundUrl,
    serpFeatures: [...new Set(dataForSeoFeatures(items, true))],
    competitorsData: organic.slice(0, 10).map((result: any) => ({
      position: result.rank_group,
      domain: result.domain,
      url: result.url,
    })),
  };
}
