import { shopifyFetch } from "./admin-api.ts";

/** Confirms Admin API credentials by loading /shop.json. */
export async function verifyShopAccess(
  shopDomain: string,
  accessToken: string,
): Promise<{ name?: string }> {
  const resp = await shopifyFetch(shopDomain, accessToken, "/shop.json");
  if (!resp.ok) {
    const text = await resp.text();
    throw new Error(
      `Shopify connection failed (${resp.status}): ${text.slice(0, 300)}`,
    );
  }
  const payload = (await resp.json()) as { shop?: { name?: string } };
  return payload.shop ?? {};
}
