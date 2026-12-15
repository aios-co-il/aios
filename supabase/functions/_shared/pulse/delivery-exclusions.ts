/** Team managers / recipients who must never receive scoped pulse digests. */
export const PULSE_DELIVERY_EXCLUDED_RECIPIENT_NAMES = ["אילנית"] as const;

/** Owner phone suffixes blocked from automated pulse on specific tenants only. */
export const PULSE_DELIVERY_EXCLUDED_PHONE_SUFFIXES = ["507677613"] as const;

/** Tenants where specific owner phones must not receive scoped pulse digests. */
export const PULSE_DELIVERY_OWNER_EXCLUDED_TENANT_SLUGS = [] as const;

/** True for a recipient name that never gets scoped pulse digests. */
export function isPulseDeliveryExcludedRecipient(
  name: string | null | undefined,
): boolean {
  const normalized = String(name || "").trim();
  if (!normalized) {
    return false;
  }
  return PULSE_DELIVERY_EXCLUDED_RECIPIENT_NAMES.some(
    (excluded) =>
      normalized === excluded || normalized.startsWith(`${excluded} `),
  );
}

/** True for an owner phone blocked from automated pulse on this tenant. */
export function isPulseDeliveryExcludedPhone(
  phone: string | null | undefined,
  tenantSlug?: string | null,
): boolean {
  const slug = String(tenantSlug || "")
    .trim()
    .toLowerCase();
  if (
    !slug ||
    !(
      PULSE_DELIVERY_OWNER_EXCLUDED_TENANT_SLUGS as ReadonlyArray<string>
    ).includes(slug)
  ) {
    return false;
  }
  const digits = String(phone || "").replace(/\D/g, "");
  if (!digits) {
    return false;
  }
  return PULSE_DELIVERY_EXCLUDED_PHONE_SUFFIXES.some((suffix) =>
    digits.endsWith(suffix),
  );
}
