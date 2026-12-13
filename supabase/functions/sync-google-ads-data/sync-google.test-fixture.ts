/** Google Ads and OAuth answers for sync.test.ts, by customer, login customer and query. */
import { adsError, metrics, stream } from "./sync-world.test-fixture.ts";

/** Google Ads and OAuth answers, by customer, login customer and query. */
export function google(
  url: URL,
  body: unknown,
  login: string | null,
  auth: string | null = null,
): Response {
  if (url.hostname === "oauth2.googleapis.com") {
    return String(body).includes("refresh_token=bad")
      ? Response.json(
          { error: "invalid_grant", error_description: "revoked" },
          { status: 400 },
        )
      : Response.json({ access_token: "fresh-token", expires_in: 3600 });
  }
  if (url.pathname.endsWith(":listAccessibleCustomers")) {
    return Response.json({ resourceNames: ["customers/9999999999", 7] });
  }
  const customer = url.pathname.split("/")[3];
  const query = String((body as { query?: string })?.query ?? "");
  if (customer === "5556667777" || auth === "Bearer token-int-newcomer") {
    return Response.json(
      { error: { message: "unauthenticated" } },
      { status: 401 },
    );
  }
  if (customer === "4445556666") {
    return adsError({ queryError: "REQUESTED_METRICS_FOR_MANAGER" });
  }
  if (
    customer === "6667778888" ||
    (customer === "3334445555" && login !== "9999999999")
  ) {
    return adsError({ authorizationError: "USER_PERMISSION_DENIED" }, 403);
  }
  if (query.includes("campaign.primary_status")) {
    return stream([
      {
        campaign: {
          id: "c1",
          name: "Live",
          status: "ENABLED",
          primaryStatus: "ELIGIBLE",
        },
      },
      {
        campaign: {
          id: "c2",
          status: "PAUSED",
          primaryStatusReasons: ["CAMPAIGN_PAUSED"],
        },
      },
      { campaign: {} },
    ]);
  }
  if (query.includes("advertising_channel_type")) {
    return stream([
      {
        segments: { date: "2026-11-24" },
        campaign: {
          id: "c1",
          name: "Form campaign",
          advertisingChannelType: "SEARCH",
        },
        metrics,
      },
      {
        segments: { date: "2026-11-23" },
        campaign: { id: "c2", name: "Promo" },
        metrics,
      },
      {
        segments: { date: "2026-11-24" },
        campaign: { id: "c3", name: "Exact" },
        metrics: {},
      },
      {
        segments: { date: "2026-11-24" },
        campaign: { id: "c4", name: "Spring sale now" },
        metrics,
      },
      {
        segments: { date: "2026-11-24" },
        campaign: { id: "c5", name: "!" },
        metrics,
      },
      {
        segments: { date: "2026-11-01" },
        campaign: { id: "c1", name: "Form campaign" },
        metrics,
      },
    ]);
  }
  if (query.includes("FROM ad_group_ad")) {
    return stream([
      {
        segments: { date: "2026-11-24" },
        campaign: { id: "c1", name: "Form campaign" },
        adGroup: { id: "g1", name: "Group" },
        adGroupAd: {
          ad: {
            id: "a1",
            name: "Ad",
            finalUrls: ["https://client.example/promo"],
            responsiveSearchAd: {
              headlines: [{ text: "Buy" }],
              descriptions: [{ text: "Now" }],
            },
          },
        },
        metrics,
      },
    ]);
  }
  if (query.includes("FROM ad_group")) {
    return customer === "2223334444"
      ? adsError({ queryError: "PROHIBITED_RESOURCE_TYPE_IN_FROM_CLAUSE" })
      : stream([
          {
            segments: { date: "2026-11-24" },
            campaign: { id: "c1", name: "Form campaign" },
            adGroup: { id: "g1", name: "Group" },
            metrics,
          },
        ]);
  }
  if (query.includes("conversion_action_category")) {
    return stream([
      {
        segments: {
          date: "2026-11-24",
          conversionActionCategory: "ADD_TO_CART",
        },
        campaign: { id: "c1" },
        metrics: { allConversions: "4" },
      },
      {
        segments: {
          date: "2026-11-24",
          conversionActionCategory: "SUBMIT_LEAD_FORM",
        },
        campaign: { id: "c1" },
        metrics: { conversions: "2", allConversions: "2" },
      },
    ]);
  }
  return Response.json([]);
}
