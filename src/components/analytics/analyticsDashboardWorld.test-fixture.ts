/** Seeded random numbers (mulberry32), so each seed builds the same world. */
export function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Rand = () => number;
/** One item of the list, chosen by the seed. */
function pick<T>(rand: Rand, items: ReadonlyArray<T>): T {
  return items[Math.floor(rand() * items.length)];
}

/** The value, or null for about a quarter of the draws. */
function maybe<T>(rand: Rand, value: T): T | null {
  return rand() < 0.25 ? null : value;
}

const SOURCES = ["google", "facebook", "newsletter", "", "tiktok"];
const REFERRERS = [
  "https://www.google.com/search?q=x",
  "https://l.facebook.com/",
  "https://example.co.il/page",
  "",
];
const DEVICES = ["desktop", "mobile", "tablet", "tv", ""];
const BROWSERS = ["Chrome", "Safari", "Firefox", "Edge", ""];
const PAGES = ["/", "/about", "/shop", "/contact", "/blog/a", ""];
const EVENTS = [
  "add_to_cart",
  "remove_from_cart",
  "purchase",
  "begin_checkout",
  "view_product",
  "form_submit",
  "click",
  "button_click",
  "outbound_click",
  "custom_x",
  "",
];
const CATEGORIES = ["ecommerce", "custom", "form", "engagement", ""];

/** One session row as site_sessions returns it. */
function session(rand: Rand, index: number, end: Date) {
  const startedAt = new Date(end.getTime() - Math.floor(rand() * 9) * 864e5);
  startedAt.setUTCHours(Math.floor(rand() * 24), Math.floor(rand() * 60));
  return {
    id: `s-${index}`,
    started_at: startedAt.toISOString(),
    duration_seconds: maybe(rand, Math.floor(rand() * 900)),
    page_count: maybe(rand, Math.floor(rand() * 12)),
    utm_source: maybe(rand, pick(rand, SOURCES)),
    utm_medium: maybe(rand, "cpc"),
    utm_campaign: maybe(rand, "spring"),
    referrer: maybe(rand, pick(rand, REFERRERS)),
    device_type: maybe(rand, pick(rand, DEVICES)),
    browser: maybe(rand, pick(rand, BROWSERS)),
    is_bounce: rand() < 0.4,
    landing_page: pick(rand, PAGES),
  };
}

/** One event row as site_events returns it. */
function event(rand: Rand) {
  const data = pick(rand, [
    null,
    { value: Math.floor(rand() * 500) },
    { revenue: String(Math.floor(rand() * 900)) },
    { other: 1 },
  ]);
  return {
    event_name: maybe(rand, pick(rand, EVENTS)),
    event_category: maybe(rand, pick(rand, CATEGORIES)),
    event_value: rand() < 0.3 ? Math.floor(rand() * 300) : null,
    event_data: data,
  };
}

/** The tables and props one seed renders the dashboard with. */
export function analyticsWorld(seed: number) {
  const rand = seeded(seed);
  const end = new Date(Date.UTC(2026, 5, 1 + Math.floor(rand() * 20), 21));
  const start = new Date(end.getTime() - Math.floor(rand() * 8) * 864e5);
  const sessions = Array.from(
    { length: rand() < 0.15 ? 0 : Math.floor(rand() * 30) },
    (_, index) => session(rand, index, end),
  );
  const comparison = Array.from(
    { length: rand() < 0.3 ? 0 : Math.floor(rand() * 20) },
    (_, index) => session(rand, index, end),
  );
  const pageviews = Array.from({ length: Math.floor(rand() * 25) }, () => ({
    page_path: maybe(rand, pick(rand, PAGES)),
    page_title: maybe(rand, pick(rand, ["Home", "About", "", "Shop"])),
  }));
  const events = Array.from({ length: Math.floor(rand() * 20) }, () =>
    event(rand),
  );
  const compareStart = new Date(start.getTime() - 7 * 864e5);
  const props = {
    tenantId: rand() < 0.1 ? null : `tenant-${seed % 3}`,
    clientId: rand() < 0.5 ? undefined : `client-${seed % 4}`,
    dateRange: { start, end },
    comparisonRange:
      rand() < 0.3 ? undefined : { start: compareStart, end: start },
    compareEnabled: rand() < 0.6,
  };
  const trackingConfig = rand() < 0.6 ? { id: `cfg-${seed % 5}` } : null;
  return {
    props,
    tables: { sessions, comparison, pageviews, events, trackingConfig },
  };
}

export type AnalyticsWorld = ReturnType<typeof analyticsWorld>;
