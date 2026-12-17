export function normalizeShopDomain(input: string): string {
  const trimmed = input
    .trim()
    .replace(/^https?:\/\//i, "")
    .replace(/\/$/, "");
  if (!trimmed) {
    throw new Error("חובה להזין דומיין חנות");
  }
  const host = trimmed.includes(".") ? trimmed : `${trimmed}.myshopify.com`;
  if (!host.endsWith(".myshopify.com")) {
    throw new Error("דומיין Shopify חייב להסתיים ב-myshopify.com");
  }
  return host.toLowerCase();
}
