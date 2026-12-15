import { type GaReport, runReport } from "./run-report.ts";

/**
 * REPORT 8: monthly organic-search sessions and users for the last 24
 * months, the long-term trend SEO reports show. An error leaves it empty.
 */
export async function fetchMonthlyOrganic(
  propertyId: string,
  accessToken: string,
): Promise<GaReport> {
  let monthlyOrganicData: GaReport = { rows: [] };
  try {
    monthlyOrganicData = await runReport(
      propertyId,
      accessToken,
      monthlyOrganicRequest(),
    );
    if (monthlyOrganicData.error) {
      console.error("Monthly organic report error:", monthlyOrganicData.error);
      monthlyOrganicData = { rows: [] };
    }
  } catch (e) {
    console.error("Monthly organic report fetch error:", e);
  }
  return monthlyOrganicData;
}

/** The request for the 24 months up to today. */
function monthlyOrganicRequest() {
  const monthlyOrganicStartDate = new Date();
  monthlyOrganicStartDate.setMonth(monthlyOrganicStartDate.getMonth() - 24);
  return {
    dateRanges: [
      {
        startDate: monthlyOrganicStartDate.toISOString().split("T")[0],
        endDate: new Date().toISOString().split("T")[0],
      },
    ],
    dimensions: [{ name: "yearMonth" }, { name: "sessionDefaultChannelGroup" }],
    metrics: [{ name: "sessions" }, { name: "totalUsers" }],
    dimensionFilter: {
      filter: {
        fieldName: "sessionDefaultChannelGroup",
        stringFilter: {
          matchType: "EXACT",
          value: "Organic Search",
          caseSensitive: false,
        },
      },
    },
    orderBys: [{ dimension: { dimensionName: "yearMonth" }, desc: false }],
    limit: 100,
  };
}
