/** Normalize a Shopify shop domain to {slug}.myshopify.com for Admin API calls. */
export function normalizeShopDomain(input: string): string {
  const trimmed = input
    .trim()
    .replace(/^https?:\/\//i, "")
    .replace(/\/.*$/, "");
  if (!trimmed) {
    throw new Error("חסר דומיין חנות");
  }
  const host = trimmed.toLowerCase();
  if (host.endsWith(".myshopify.com")) {
    return host;
  }
  const slug = host.replace(/\.myshopify\.com$/i, "");
  return `${slug}.myshopify.com`;
}

/** Admin REST base URL for a shop (API version pinned). */
export function adminApiBase(shopDomain: string): string {
  return `https://${normalizeShopDomain(shopDomain)}/admin/api/2025-01`;
}
