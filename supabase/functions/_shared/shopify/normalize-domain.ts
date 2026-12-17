/** Shopify Admin API host from a store domain or URL. */
export function normalizeShopifyDomain(input: string): string {
  const trimmed = input
    .trim()
    .replace(/^https?:\/\//i, "")
    .replace(/\/$/, "");
  if (!trimmed) {
    throw new Error("חובה להזין דומיין חנות");
  }
  if (trimmed.includes("/")) {
    throw new Error("דומיין החנות לא תקין");
  }
  const host = trimmed.includes(".") ? trimmed : `${trimmed}.myshopify.com`;
  if (!host.endsWith(".myshopify.com")) {
    throw new Error("דומיין Shopify חייב להסתיים ב-myshopify.com");
  }
  return host.toLowerCase();
}
