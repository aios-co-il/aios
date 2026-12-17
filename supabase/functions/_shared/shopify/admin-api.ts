import { adminApiBase } from "./domain.ts";

const USER_AGENT = "AIOS-ShopifySync/1.0.0";

export type ShopifyFetchOptions = {
  method?: string;
  query?: Record<string, string | number | undefined>;
  body?: unknown;
};

/** Single Shopify Admin API request (token never logged). */
export async function shopifyFetch(
  shopDomain: string,
  accessToken: string,
  path: string,
  options: ShopifyFetchOptions = {},
): Promise<Response> {
  const url = new URL(
    `${adminApiBase(shopDomain)}${path.startsWith("/") ? path : `/${path}`}`,
  );
  for (const [k, v] of Object.entries(options.query || {})) {
    if (v !== undefined && v !== "") {
      url.searchParams.set(k, String(v));
    }
  }
  return await fetch(url.toString(), {
    method: options.method || "GET",
    headers: {
      "X-Shopify-Access-Token": accessToken,
      "Content-Type": "application/json",
      Accept: "application/json",
      "User-Agent": USER_AGENT,
    },
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
}

/** Follow Shopify cursor pagination via Link `rel="next"` (page_info). */
export async function fetchAllPages<T>(
  shopDomain: string,
  accessToken: string,
  path: string,
  rootKey: string,
  query: Record<string, string | number | undefined> = {},
  maxPages = 200,
): Promise<Array<T>> {
  const all: Array<T> = [];
  let pageInfo: string | null = null;
  for (let page = 0; page < maxPages; page++) {
    const pageQuery = pageInfo
      ? { limit: 250, page_info: pageInfo }
      : { ...query, limit: 250 };
    const resp = await shopifyFetch(shopDomain, accessToken, path, {
      query: pageQuery,
    });
    if (!resp.ok) {
      const text = await resp.text();
      throw new Error(`Shopify API ${resp.status}: ${text.slice(0, 500)}`);
    }
    const json = (await resp.json()) as Record<string, Array<T>>;
    const batch = json[rootKey] || [];
    all.push(...batch);
    const next = parseNextPageInfo(resp.headers.get("link"));
    if (!next || batch.length === 0) {
      break;
    }
    pageInfo = next;
  }
  return all;
}

function parseNextPageInfo(linkHeader: string | null): string | null {
  if (!linkHeader) {
    return null;
  }
  const parts = linkHeader.split(",");
  for (const part of parts) {
    const m = part.match(/<[^>]*[?&]page_info=([^&>]+)[^>]*>;\s*rel="next"/i);
    if (m) {
      return decodeURIComponent(m[1]);
    }
  }
  return null;
}
