import { assert, assertEquals, assertStringIncludes } from "jsr:@std/assert@1";
import { describe, it } from "jsr:@std/testing/bdd";
import { buildPulseDetailReport } from "./report.ts";

const DASHBOARD = "https://aios.co.il/t/dmm/dmm-dashboard";

const leadCampaign = {
  campaign_name: "לידים - נובמבר",
  goal: "leads",
  platform: "meta",
  delivery_status: "active",
  status: "warning",
  spend_7d: 1234.6,
  outcomes_7d: 30,
  efficiency_7d: 41.15,
  data_fresh_through: "2026-12-07",
  last_change_at: "2026-12-05T10:00:00Z",
};

const salesCampaign = {
  campaign_name: "מכירות",
  goal: "ecommerce",
  platform: "google",
  delivery_status: "paused",
  status: "healthy",
  spend_7d: 500,
  outcomes_7d: 4,
  revenue_7d: 2000,
  efficiency_7d: 4,
  data_fresh_through: "2026-12-07",
  last_change_at: "2026-12-06T08:00:00Z",
};

describe("buildPulseDetailReport", () => {
  it("shows each client's card header and its spending campaigns by goal", () => {
    const text = buildPulseDetailReport(
      [
        {
          client_id: "b",
          client_name: "בטא",
          agency_name: "DMM",
          status: "warning",
          calculated_at: "2026-12-08T05:07:00Z",
          last_client_call_at: "2026-12-01T09:00:00Z",
          campaign_breakdown: [
            leadCampaign,
            salesCampaign,
            { ...leadCampaign, campaign_name: "כבוי", spend_7d: 0 },
          ],
        },
        {
          client_id: "a",
          client_name: "אלפא",
          agency_name: "DMM",
          status: "healthy",
          calculated_at: "2026-12-08T05:07:00Z",
          last_client_call_at: null,
          no_recent_client_call: true,
          campaign_breakdown: [],
        },
      ],
      { title: "לאון", dashboardUrl: DASHBOARD },
    );

    const lines = text.split("\n");
    assertEquals(lines[0], "*בדיקת דופק — לאון* (2 לקוחות)");
    assertEquals(lines[1], "חושבה: 08.12, 07:07");
    assert(text.indexOf("*אלפא*") < text.indexOf("*בטא*"));
    assertStringIncludes(
      text,
      "🟡 תשומת לב · שיחת לקוח: 01.12 · נגיעה בקמפיין: 06.12",
    );
    assertStringIncludes(
      text,
      "• 🟡 לידים - נובמבר (Meta, פעיל): הוצאה ₪1,235 · לידים 30 · עלות לליד ₪41 | נתונים עד 07.12 · שינוי אחרון 05.12",
    );
    assertStringIncludes(
      text,
      "• 🟢 מכירות (Google Ads, מושהה): הוצאה ₪500 · רכישות 4 · הכנסה ₪2,000 · ROAS 4.00",
    );
    assert(!text.includes("כבוי"));
    assertStringIncludes(text, "שיחת לקוח: — 📞");
    assertStringIncludes(text, "אין קמפיינים עם הוצאה ב-7 הימים האחרונים");
    assertEquals(lines.at(-1), DASHBOARD);
  });

  it("adds the critical issues block and works without a title", () => {
    const text = buildPulseDetailReport(
      [{ client_id: "a", client_name: "אלפא", status: "critical" }],
      {
        title: null,
        dashboardUrl: DASHBOARD,
        criticalIssues: [
          {
            clientId: "a",
            clientName: "אלפא",
            alertType: "billing_blocked",
            label: "חסימת תשלום",
            campaignName: null,
          },
        ],
      },
    );

    assert(text.startsWith("*בדיקת דופק* (1 לקוחות)"));
    assertStringIncludes(text, "🔴 דורש טיפול:\n• אלפא: חסימת תשלום");
  });
});
