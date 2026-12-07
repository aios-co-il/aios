import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { stubResizeObserver } from "@/test/stubResizeObserver";
import { withTestQuery } from "@/test/withTestQuery";
import SharedDashboard from "./SharedDashboard";

const settings = { currency: "ILS", campaign_type: "leads" };

/** A UTC day this many days ago, as yyyy-MM-dd. */
function daysAgo(days: number): string {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);
}

/** A Facebook row at a level as public-dashboard returns it. */
function facebookRow(id: string, data: Record<string, unknown>) {
  return {
    id,
    created_at: `${daysAgo(2)}T08:00:00Z`,
    data: {
      date: daysAgo(2),
      campaign_id: "c1",
      campaign_name: "קמפיין לידים",
      campaign_type: "leads",
      spend: 100,
      clicks: 20,
      impressions: 1500,
      leads: 5,
      ...data,
    },
    _source: "facebook_insights",
    _tableId: "facebook",
    _tableName: "Facebook",
  };
}

const CAMPAIGN_ROW = facebookRow("c", { entity_level: "campaign" });
const ADSET_ROW = facebookRow("s", {
  entity_level: "adset",
  adset_id: "s1",
  adset_name: "קהל חם",
});
const AD_ROW = facebookRow("a", {
  entity_level: "ad",
  adset_id: "s1",
  adset_name: "קהל חם",
  ad_id: "120210000000000001",
  ad_name: "מודעת אביב",
});
const PREVIEW_SRC =
  "https://www.facebook.com/ads/api/preview_iframe.php?d=AQ1&t=AQ2";

/** A public-dashboard answer holding these records. */
function bodyWith(records: Array<ReturnType<typeof facebookRow>>) {
  return {
    dashboard: {
      id: "dash-1",
      name: "דשבורד לקוח",
      client_id: "client-1",
      client_name: "לקוח בדיקה",
      agency_name: "סוכנות בדיקה",
      dashboard_type: "client",
      settings: {},
    },
    tables: [
      {
        id: "facebook",
        name: "Facebook",
        integration_type: "facebook_insights",
        integration_settings: settings,
      },
    ],
    records,
    woocommerce: { sites: [], orders: [] },
    ahrefs_reports: [],
    seo_ga_records: [],
    seo_gsc_records: [],
    gsc_multi_period: null,
    maskyoo_snapshots: [],
    maskyoo_period: null,
    seo_keyword_relevance: { force_relevant: [], force_irrelevant: [] },
    seo_monthly: { months: [] },
    has_email_restriction: false,
  };
}

/**
 * The page at its share route. public-dashboard leaves Meta's ad set rows out
 * of the link's read; the Meta-only read (`levels=meta`) answers its tables
 * and Meta rows at every level, or fails with `metaStatus`.
 */
function renderPage(metaStatus = 200) {
  const fetchMock = vi.fn<typeof fetch>(async (input) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    if (url.pathname.endsWith("/functions/v1/ad-preview")) {
      return Response.json({ src: PREVIEW_SRC });
    }
    if (url.searchParams.get("levels") !== "meta") {
      return Response.json(bodyWith([CAMPAIGN_ROW]));
    }
    if (metaStatus !== 200) {
      return Response.json(
        { error: "Internal server error" },
        {
          status: metaStatus,
        },
      );
    }
    const { tables } = bodyWith([]);
    return Response.json({
      tables,
      records: [CAMPAIGN_ROW, ADSET_ROW, AD_ROW],
    });
  });
  vi.stubGlobal("fetch", fetchMock);
  render(
    withTestQuery(
      <MemoryRouter initialEntries={["/shared/dashboard/share-token"]}>
        <Routes>
          <Route
            path="/shared/dashboard/:shareToken"
            element={<SharedDashboard />}
          />
        </Routes>
      </MemoryRouter>,
    ),
  );
  return fetchMock;
}

beforeAll(stubResizeObserver);

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("SharedDashboard ad set and ad tabs", () => {
  it("shows the internal dashboard's level tabs and reads ad sets on demand", async () => {
    vi.stubEnv("VITE_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "publishable-key");
    vi.spyOn(console, "log").mockImplementation(() => {});
    const user = userEvent.setup();
    const fetchMock = renderPage();

    await screen.findByRole("heading", { name: "דשבורד לקוח" });
    await user.click(screen.getAllByRole("tab", { name: /Facebook/ })[0]);
    expect(screen.getByRole("tab", { name: "קמפיינים" })).toBeTruthy();
    expect(metaLevelReads(fetchMock)).toBe(0);

    await user.click(screen.getByRole("tab", { name: "קבוצות מודעות" }));

    expect(await screen.findByText(/קהל חם/)).toBeTruthy();
    expect(metaLevelReads(fetchMock)).toBe(1);
  });

  it("opens an ad's preview through the dashboard's share link", async () => {
    vi.stubEnv("VITE_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "publishable-key");
    vi.spyOn(console, "log").mockImplementation(() => {});
    const user = userEvent.setup();
    const fetchMock = renderPage();

    await screen.findByRole("heading", { name: "דשבורד לקוח" });
    await user.click(screen.getAllByRole("tab", { name: /Facebook/ })[0]);
    await user.click(screen.getByRole("tab", { name: "מודעות" }));
    await user.click(await screen.findByRole("button", { name: /מודעת אביב/ }));

    const frame = await screen.findByTitle(/תצוגה מקדימה: מודעת אביב/);
    expect(frame).toHaveAttribute("src", PREVIEW_SRC);
    expect(await adPreviewBodies(fetchMock)).toEqual([
      {
        ad_id: "120210000000000001",
        table_id: "facebook",
        dashboard_share_token: "share-token",
      },
    ]);
  });

  it("says so when the ad set rows cannot be read", async () => {
    vi.stubEnv("VITE_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "publishable-key");
    vi.spyOn(console, "log").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
    const user = userEvent.setup();
    renderPage(500);

    await screen.findByRole("heading", { name: "דשבורד לקוח" });
    await user.click(screen.getAllByRole("tab", { name: /Facebook/ })[0]);
    await user.click(screen.getByRole("tab", { name: "קבוצות מודעות" }));

    expect(await screen.findByText(/טעינת הנתונים ברמה זו נכשלה/)).toBeTruthy();
    expect(screen.queryByText(/אין עדיין נתונים/)).toBeNull();
  });
});

/** How many public-dashboard reads were the Meta-only read of every level. */
function metaLevelReads(fetchMock: ReturnType<typeof renderPage>): number {
  return fetchMock.mock.calls.filter(
    ([input]) => new URL(String(input)).searchParams.get("levels") === "meta",
  ).length;
}

/** The bodies the page sent to ad-preview. */
async function adPreviewBodies(
  fetchMock: ReturnType<typeof renderPage>,
): Promise<Array<unknown>> {
  const requests = fetchMock.mock.calls
    .map(([input, init]) => new Request(input, init))
    .filter((request) => request.url.endsWith("/functions/v1/ad-preview"));
  return Promise.all(requests.map((request) => request.json()));
}
