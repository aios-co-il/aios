import { buildWooAttributionLabel } from "../wooAttribution.ts";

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
  attrs: Array<{ name?: string; value?: string }> | undefined,
  name: string,
): string | null {
  const row = (attrs || []).find((a) => a.name === name);
  const v = row?.value;
  return v ? String(v) : null;
}

function utmFromLanding(landing: string | null): {
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
} {
  if (!landing) {
    return { utm_source: null, utm_medium: null, utm_campaign: null };
  }
  try {
    const u = new URL(landing);
    return {
      utm_source: u.searchParams.get("utm_source"),
      utm_medium: u.searchParams.get("utm_medium"),
      utm_campaign: u.searchParams.get("utm_campaign"),
    };
  } catch {
    return { utm_source: null, utm_medium: null, utm_campaign: null };
  }
}

/** Build attribution compatible with Woo dashboards (shared label logic). */
export function extractShopifyOrderAttribution(order: {
  landing_site?: string | null;
  referring_site?: string | null;
  source_name?: string | null;
  note_attributes?: Array<{ name?: string; value?: string }>;
}): ShopifyOrderAttribution {
  const landing = order.landing_site || null;
  const fromLanding = utmFromLanding(landing);
  const utm_source =
    noteAttr(order.note_attributes, "utm_source") ||
    fromLanding.utm_source ||
    order.source_name ||
    null;
  const utm_medium =
    noteAttr(order.note_attributes, "utm_medium") || fromLanding.utm_medium;
  const attr = {
    source_type: order.source_name || null,
    utm_source,
    utm_medium,
    utm_campaign:
      noteAttr(order.note_attributes, "utm_campaign") ||
      fromLanding.utm_campaign,
    utm_content: noteAttr(order.note_attributes, "utm_content"),
    utm_term: noteAttr(order.note_attributes, "utm_term"),
    referrer: order.referring_site || null,
    session_entry: landing,
    device_type: null,
  };
  return { ...attr, label: buildWooAttributionLabel(attr) };
}
