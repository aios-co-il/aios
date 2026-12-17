import { normalizeShopifyDomain } from "./normalize-domain.ts";

const API_VERSION = "2024-10";
const PAGE_LIMIT = 250;

export type ShopifyClient = {
  shopDomain: string;
  accessToken: string;
};

export function shopifyClient(
  shopDomain: string,
  accessToken: string,
): ShopifyClient {
  return {
    shopDomain: normalizeShopifyDomain(shopDomain),
    accessToken: accessToken.trim(),
  };
}

async function shopifyFetch(
  client: ShopifyClient,
  path: string,
  params: Record<string, string> = {},
): Promise<Response> {
  const url = new URL(
    `https://${client.shopDomain}/admin/api/${API_VERSION}/${path}`,
  );
  for (const [k, v] of Object.entries(params)) {
    url.searchParams.set(k, v);
  }
  return fetch(url.toString(), {
    headers: {
      "X-Shopify-Access-Token": client.accessToken,
      Accept: "application/json",
    },
  });
}

export async function shopifyGetJson<T>(
  client: ShopifyClient,
  path: string,
  params: Record<string, string> = {},
): Promise<T> {
  const resp = await shopifyFetch(client, path, params);
  if (!resp.ok) {
    const text = await resp.text();
    throw new Error(`Shopify API error ${resp.status}: ${text.slice(0, 500)}`);
  }
  return resp.json() as Promise<T>;
}

/** Walk Shopify cursor pages via Link header. */
export async function shopifyFetchAll<T>(
  client: ShopifyClient,
  path: string,
  listKey: string,
  params: Record<string, string> = {},
  maxPages = 200,
): Promise<Array<T>> {
  const collected: Array<T> = [];
  let pageParams = { ...params, limit: String(PAGE_LIMIT) };
  let page = 0;

  while (page < maxPages) {
    page++;
    const resp = await shopifyFetch(client, path, pageParams);
    if (!resp.ok) {
      const text = await resp.text();
      throw new Error(
        `Shopify API error ${resp.status}: ${text.slice(0, 500)}`,
      );
    }
    const body = (await resp.json()) as Record<string, unknown>;
    const batch = (body[listKey] as Array<T> | undefined) || [];
    collected.push(...batch);

    const link = resp.headers.get("link") || resp.headers.get("Link");
    const next = link?.match(/<([^>]+)>;\s*rel="next"/i)?.[1];
    if (!next || batch.length < PAGE_LIMIT) {
      break;
    }
    const nextUrl = new URL(next);
    pageParams = Object.fromEntries(nextUrl.searchParams.entries());
  }

  return collected;
}
