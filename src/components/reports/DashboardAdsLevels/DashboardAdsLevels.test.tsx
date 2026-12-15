import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { beforeAll, describe, expect, it } from "vitest";
import { FacebookReportTab } from "@/components/FacebookReportTab/FacebookReportTab";
import {
  type AdsEntityLevel,
  filterRecordsByEntityLevel,
} from "@/lib/adsEntityLevel";
import { formatCurrency, formatUnitCost } from "@/lib/currency";
import {
  type DashboardAdsRecord,
  dashboardFacebookCampaigns,
  dashboardRecordGoalOf,
} from "@/lib/dashboardCampaignGoals";
import { stubResizeObserver } from "@/test/stubResizeObserver";
import { withTestQuery } from "@/test/withTestQuery";
import { DashboardAdsLevels } from "./DashboardAdsLevels";

/** One day of a Meta row at a level, as a dashboard tags its records. */
function metaRow(level: AdsEntityLevel, data: Record<string, unknown>) {
  return {
    _source: "facebook_insights",
    _tableId: "fb",
    data: {
      date: "2026-10-20",
      campaign_id: "c1",
      campaign_name: "קמפיין לידים",
      campaign_type: "leads",
      entity_level: level,
      impressions: 1000,
      clicks: 50,
      spend: 137,
      leads: 4,
      ...data,
    },
  };
}

const TABLES = [
  {
    id: "fb",
    integration_type: "facebook_insights",
    integration_settings: { currency: "ILS", campaign_type: "leads" },
  },
  {
    id: "google",
    integration_type: "google_ads",
    integration_settings: { currency: "ILS", campaign_type: "leads" },
  },
];

// The ad set and ad rows repeat the campaign's spend; a sum over every
// level would triple it.
const META_RECORDS = [
  metaRow("campaign", {}),
  metaRow("adset", { adset_id: "s1", adset_name: "קהל חם" }),
  metaRow("ad", {
    adset_id: "s1",
    adset_name: "קהל חם",
    ad_id: "a1",
    ad_name: "וידאו המלצה",
  }),
];

/** The Facebook tab as the dashboards build it, with the level tabs. */
function FacebookTab({
  records,
  failed = false,
}: {
  records: Array<DashboardAdsRecord>;
  failed?: boolean;
}) {
  const [level, setLevel] = useState<AdsEntityLevel>("campaign");
  const campaignRows = filterRecordsByEntityLevel(META_RECORDS, "campaign");
  return (
    <FacebookReportTab
      campaigns={dashboardFacebookCampaigns(
        campaignRows,
        dashboardRecordGoalOf(campaignRows, TABLES),
      )}
      records={campaignRows}
      tables={TABLES}
      formatCurrency={(value) => formatCurrency(value, "ILS")}
      formatUnitCost={(value) => formatUnitCost(value, "ILS")}
      formatNumber={(value) => String(Math.round(value))}
      renderTables={(campaignTables) => (
        <DashboardAdsLevels
          platform="facebook"
          records={records}
          tables={TABLES}
          level={level}
          onLevelChange={setLevel}
          campaignTables={campaignTables}
          adPreviewOf={() => null}
          failed={failed}
        />
      )}
    />
  );
}

/** The headline figures' text: the KPI strip around the spend card. */
function kpiStrip(): string {
  return screen.getByText("הוצאה כוללת").closest(".grid")?.textContent ?? "";
}

/** The spend card's own text: the KPI strip's cell holding its label. */
function spendCard(): string {
  const label = screen.getByText("הוצאה כוללת");
  const strip = label.closest(".grid");
  const card = Array.from(strip?.children ?? []).find((cell) =>
    cell.contains(label),
  );
  return card?.textContent ?? "";
}

beforeAll(stubResizeObserver);

describe("DashboardAdsLevels", () => {
  it("lists the Facebook ad sets and ads of the picked tab", async () => {
    const user = userEvent.setup();
    render(withTestQuery(<FacebookTab records={META_RECORDS} />));

    expect(screen.getByText("קמפיינים לידים - Facebook")).toBeTruthy();
    await user.click(screen.getByRole("tab", { name: "קבוצות מודעות" }));

    expect(screen.queryByText("קמפיינים לידים - Facebook")).toBeNull();
    expect(screen.getByText(/קהל חם/)).toBeTruthy();
    expect(screen.queryByText(/וידאו המלצה/)).toBeNull();

    await user.click(screen.getByRole("tab", { name: "מודעות" }));

    expect(screen.getByText(/וידאו המלצה/)).toBeTruthy();
  });

  it("keeps the tab's headline figures at the campaign sums", async () => {
    const user = userEvent.setup();
    render(withTestQuery(<FacebookTab records={META_RECORDS} />));
    const campaignFigures = kpiStrip();

    await user.click(screen.getByRole("tab", { name: "מודעות" }));

    expect(kpiStrip()).toBe(campaignFigures);
    // One campaign row's spend; a sum over every level would be 411.
    expect(spendCard()).toContain("137");
    expect(campaignFigures).not.toContain("411");
  });

  it("says when a level has no rows yet", async () => {
    const user = userEvent.setup();
    render(withTestQuery(<FacebookTab records={[META_RECORDS[0]]} />));

    await user.click(screen.getByRole("tab", { name: "קבוצות מודעות" }));

    expect(
      screen.getByText("אין עדיין נתונים ברמת קבוצות מודעות."),
    ).toBeTruthy();
  });

  it("says when the level's rows could not be read", async () => {
    const user = userEvent.setup();
    render(withTestQuery(<FacebookTab records={[META_RECORDS[0]]} failed />));

    await user.click(screen.getByRole("tab", { name: "קבוצות מודעות" }));

    expect(screen.getByText(/טעינת הנתונים ברמה זו נכשלה/)).toBeTruthy();
    expect(screen.queryByText(/אין עדיין נתונים/)).toBeNull();
  });

  it("lists the Google Ads ad groups of the report table", async () => {
    const user = userEvent.setup();
    const googleRecords = [
      {
        _source: "google_ads",
        _tableId: "google",
        data: {
          date: "2026-10-20",
          campaign_id: "g1",
          campaign_name: "חיפוש",
          entity_level: "adset",
          ad_group_id: "ag1",
          ad_group_name: "מילות מותג",
          cost: 80,
          clicks: 10,
          impressions: 300,
          conversions: 2,
        },
      },
    ];

    /** The Google tab's tables with the level tabs. */
    function GoogleTab() {
      const [level, setLevel] = useState<AdsEntityLevel>("campaign");
      return (
        <DashboardAdsLevels
          platform="google_ads"
          records={[...META_RECORDS, ...googleRecords]}
          tables={TABLES}
          level={level}
          onLevelChange={setLevel}
          campaignTables={<p>טבלאות הקמפיינים</p>}
          adPreviewOf={(tableId) => ({ tableId })}
        />
      );
    }
    render(withTestQuery(<GoogleTab />));

    expect(screen.getByText("טבלאות הקמפיינים")).toBeTruthy();
    await user.click(screen.getByRole("tab", { name: "קבוצות מודעות" }));

    expect(screen.getByText(/מילות מותג/)).toBeTruthy();
    expect(screen.queryByText(/קהל חם/)).toBeNull();
  });
});
