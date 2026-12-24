import { REPORT_POSITIVE, ReportTd } from "@/components/report-ui/ReportTable";
import { ratio } from "@/lib/reportNumber";
import { cn } from "@/lib/utils";
import type { GoogleAdsFormatters } from "../GoogleAdsCampaignSection/types";
import type { PlatformCampaign } from "./destinationGroups";

/**
 * The figures of the given campaigns added up. Traffic campaigns are not
 * measured by results, so their spend stays out of the cost per result.
 */
export function PlatformFigureCells({
  campaigns,
  format,
}: {
  campaigns: Array<PlatformCampaign>;
  format: GoogleAdsFormatters;
}) {
  const measured = campaigns.filter(({ goal }) => goal !== "traffic");
  const clicks = sumOf(campaigns, "clicks");
  const impressions = sumOf(campaigns, "impressions");
  const results = sumOf(measured, "results");
  const cost = ratio(sumOf(measured, "spend"), results);
  return (
    <>
      <ReportTd>{format.formatCurrency(sumOf(campaigns, "spend"))}</ReportTd>
      <ReportTd>{format.formatNumber(impressions)}</ReportTd>
      <ReportTd>{format.formatNumber(clicks)}</ReportTd>
      <ReportTd>{(ratio(clicks, impressions) * 100).toFixed(2)}%</ReportTd>
      <ReportTd className={cn(results > 0 && REPORT_POSITIVE)}>
        {measured.length > 0 ? format.formatNumber(results) : "-"}
      </ReportTd>
      <ReportTd>{cost > 0 ? format.formatCurrency(cost) : "-"}</ReportTd>
    </>
  );
}

/** One figure added up over the campaigns. */
function sumOf(
  campaigns: Array<PlatformCampaign>,
  figure: "spend" | "impressions" | "clicks" | "results",
): number {
  return campaigns.reduce((sum, campaign) => sum + campaign[figure], 0);
}
