/** The tenant data, Google Ads answers and Elementor submissions sync.test.ts runs against. */

export const TENANT = "tenant-1";

/** A Google Ads report table. */
function table(id: string, settings: object, extra: object = {}) {
  return {
    id,
    tenant_id: TENANT,
    integration_type: "google_ads",
    client_id: "client-1",
    campaign_active: true,
    integration_settings: { date_range: "last_7_days", ...settings },
    ...extra,
  };
}

/** A Google Ads connection. */
function connection(id: string, settings: object, extra: object = {}) {
  return {
    id,
    tenant_id: TENANT,
    integration_type: "google_ads",
    is_active: true,
    api_key: `token-${id}`,
    updated_at: "2026-11-01T00:00:00Z",
    settings,
    ...extra,
  };
}

export const tables = {
  crm_tables: [
    table("t-main", {
      customer_id: "111-222-3333",
      integrationId: "int-pinned",
    }),
    table("t-mcc", { customer_id: "3334445555" }),
    table("t-mgr", { customer_id: "4445556666", date_range: "this_week" }),
    table("t-401", { customer_id: "5556667777", date_range: "yesterday" }),
    table("t-fail", { customer_id: "6667778888", date_range: "last_week" }),
    table("t-lower", { customer_id: "2223334444", manager_id: "7778889999" }),
    table("t-known", { customer_id: "8889990000", manager_id: "7778889999" }),
    table("t-make", { customer_id: "1", data_source: "make_api" }),
    table("t-nocust", { date_range: "this_month" }),
    table("t-fb", {}, { integration_type: "facebook_ads" }),
    table("t-off", { customer_id: "1112223333" }, { campaign_active: false }),
    table("t-other", { customer_id: "1112223333" }, { tenant_id: "tenant-2" }),
    // Unpinned, in a tenant whose newest connection Google rejects (13.12).
    table(
      "t-hijack",
      { customer_id: "9990001111", date_range: "yesterday" },
      { tenant_id: "tenant-3" },
    ),
    table("t-badrefresh", {
      customer_id: "1112223333",
      integrationId: "int-bad",
    }),
  ],
  tenant_integrations: [
    connection("int-other", { expires_at: "2027-01-01T00:00:00Z" }),
    connection("int-pinned", {
      refresh_token: "refresh-pinned",
      expires_at: "2026-01-01T00:00:00Z",
      needs_reauth: true,
    }),
    connection("int-bad", {
      refresh_token: "bad",
      expires_at: "2026-01-01T00:00:00Z",
    }),
    connection(
      "int-newcomer",
      { expires_at: "2027-01-01T00:00:00Z" },
      { tenant_id: "tenant-3", updated_at: "2026-11-24T00:00:00Z" },
    ),
    connection(
      "int-agency",
      { expires_at: "2027-01-01T00:00:00Z" },
      { tenant_id: "tenant-3" },
    ),
    connection(
      "int-reauth",
      { needs_reauth: true },
      { updated_at: "2026-11-20T00:00:00Z" },
    ),
  ],
  social_media_wordpress_sites: [
    {
      id: "site-1",
      client_id: "client-1",
      is_active: true,
      site_url: "https://client.example",
      campaign_form_mapping: { "form-9": "c1" },
      campaign_url_mapping: { promo: "c2" },
    },
  ],
  crm_fields: [{ id: "f-date", table_id: "t-main", key: "date" }],
};

export const SUBMISSIONS = {
  success: true,
  submissions: [
    {
      created_at: "2026-11-24T08:00:00Z",
      form_id: "form-9",
      form_name: "Contact",
    },
    {
      created_at: "2026-11-24T09:00:00Z",
      gad_campaignid: "c3",
      source: "google_ads",
    },
    {
      created_at: "2026-11-23T09:00:00Z",
      source: "google",
      referer: "https://client.example/promo/x",
    },
    {
      created_at: "2026-11-24T10:00:00Z",
      source: "google",
      slug: "spring-sale",
    },
    { created_at: "2026-11-24T10:00:00Z", source: "test", form_id: "form-9" },
    { created_at: "", form_id: "form-9" },
  ],
};

/** One searchStream answer: a single batch of rows. */
export function stream(results: Array<object>): Response {
  return Response.json([{ results }]);
}

/** Google's answer for an error with a code in its details. */
export function adsError(code: Record<string, string>, status = 400): Response {
  return Response.json(
    [
      {
        error: {
          message: "Request contains an invalid argument.",
          details: [{ errors: [{ message: "Nope", errorCode: code }] }],
        },
      },
    ],
    { status },
  );
}

export const metrics = {
  impressions: "100",
  clicks: "10",
  ctr: "0.1",
  averageCpc: "500000",
  costMicros: "5000000",
  conversions: "2",
  conversionsValue: "40",
  allConversions: "3",
  allConversionsValue: "50",
  costPerConversion: "2500000",
};
