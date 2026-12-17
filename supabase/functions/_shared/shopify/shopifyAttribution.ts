/** Mirrors src/lib/shopifyAttribution.ts and woo attribution shape for dashboards. */

export type ShopifyOrderAttribution = {
  source_type: string | null;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  utm_content: string | null;
  utm_term: string | null;
  referrer: string | null;
  session_entry: string | null;
  device_type: string | null;
  label: string;
};

function noteAttr(
  noteAttributes: Array<{ name?: string; value?: string }> | undefined,
  name: string,
): string | null {
  const row = (noteAttributes || []).find((n) => n.name === name);
  const value = row?.value;
  if (!value) {
    return null;
  }
  return String(value);
}

export function buildShopifyAttributionLabel(
  attr: {
    utm_source?: string | null;
    utm_medium?: string | null;
    referrer?: string | null;
    session_entry?: string | null;
  } | null,
): string {
  if (!attr) {
    return "לא ידוע";
  }
  const src = (attr.utm_source || "").toLowerCase();
  const med = (attr.utm_medium || "").toLowerCase();
  const ref = (attr.referrer || "").toLowerCase();
  const entry = (attr.session_entry || "").toLowerCase();

  if (
    src === "fb" ||
    src === "facebook" ||
    ref.includes("facebook") ||
    entry.includes("fbclid")
  ) {
    return med === "paid" || med === "cpc" ? "Facebook ממומן" : "Facebook";
  }
  if (
    src === "google" ||
    src.includes("google") ||
    ref.includes("google") ||
    entry.includes("gclid")
  ) {
    return med === "paid" || med === "cpc" || med === "ppc"
      ? "Google Ads"
      : "Google";
  }
  if (src) {
    return src;
  }
  if (ref) {
    try {
      return new URL(ref).hostname;
    } catch {
      return ref.slice(0, 80);
    }
  }
  return "ישיר / לא ידוע";
}

export function extractShopifyOrderAttribution(order: {
  landing_site?: string | null;
  referring_site?: string | null;
  note_attributes?: Array<{ name?: string; value?: string }>;
}): ShopifyOrderAttribution {
  const note = order.note_attributes;
  const utm_source =
    noteAttr(note, "utm_source") || noteAttr(note, "UTM Source");
  const utm_medium =
    noteAttr(note, "utm_medium") || noteAttr(note, "UTM Medium");
  const utm_campaign =
    noteAttr(note, "utm_campaign") || noteAttr(note, "UTM Campaign");
  const utm_content = noteAttr(note, "utm_content");
  const utm_term = noteAttr(note, "utm_term");

  const session_entry = order.landing_site || null;
  const referrer = order.referring_site || null;

  const core = {
    source_type: utm_source ? "utm" : referrer ? "referral" : "direct",
    utm_source,
    utm_medium,
    utm_campaign,
    utm_content,
    utm_term,
    referrer,
    session_entry,
    device_type: null,
  };

  return { ...core, label: buildShopifyAttributionLabel(core) };
}
