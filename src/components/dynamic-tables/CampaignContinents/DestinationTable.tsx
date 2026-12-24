import { useMemo, useState } from "react";
import { Globe } from "lucide-react";
import { ReportSection } from "@/components/report-ui/ReportSection";
import {
  ReportNameCell,
  ReportTable,
  ReportTd,
  ReportTh,
  ReportTr,
} from "@/components/report-ui/ReportTable";
import { ShowOffRowsToggle } from "@/components/report-ui/ShowOffRowsToggle";
import { getIntegrationIcon } from "@/lib/integrationIcons";
import { cn } from "@/lib/utils";
import type { GoogleAdsFormatters } from "../GoogleAdsCampaignSection/types";
import { destinationGroups, type PlatformCampaign } from "./destinationGroups";
import { PlatformFigureCells } from "./PlatformFigureCells";

type Platform = PlatformCampaign["platform"];

type Props = {
  title: string;
  campaigns: Array<PlatformCampaign>;
  /** Each platform's formatters, in its own account's currency. */
  formats: Record<Platform, GoogleAdsFormatters>;
};

const HEADERS = [
  "יעד",
  "קמפיין",
  "הוצאה",
  "חשיפות",
  "קליקים",
  "CTR",
  "תוצאות",
  "עלות לתוצאה",
];

/** Google rows are orange and Facebook rows blue, so a pair reads apart. */
const PLATFORM_ROWS: Record<
  Platform,
  { label: string; icon: string; tint: string }
> = {
  google: {
    label: "Google Ads",
    icon: "google_ads",
    tint: "bg-orange-50 hover:bg-orange-100 dark:bg-orange-950/40 dark:hover:bg-orange-950/60",
  },
  facebook: {
    label: "Facebook",
    icon: "facebook",
    tint: "bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/40 dark:hover:bg-blue-950/60",
  },
};

/**
 * One continent's campaigns of both platforms by destination: the Google and
 * Facebook campaigns of the same trip one above the other, then a total row
 * per platform. Amounts keep their own currency and are never added together.
 */
export function DestinationTable({ title, campaigns, formats }: Props) {
  const [showOff, setShowOff] = useState(true);
  const shown = useMemo(
    () => (showOff ? campaigns : campaigns.filter(({ on }) => on)),
    [campaigns, showOff],
  );
  const groups = useMemo(() => destinationGroups(shown), [shown]);
  return (
    <ReportSection
      title={title}
      mark={<Globe className="h-5 w-5 text-sky-600" />}
      actions={
        <ShowOffRowsToggle
          level="campaign"
          checked={showOff}
          onCheckedChange={setShowOff}
        />
      }
    >
      <ReportTable
        head={HEADERS.map((label) => (
          <ReportTh key={label}>{label}</ReportTh>
        ))}
      >
        {groups.map((group) =>
          group.campaigns.map((campaign, index) => (
            <ReportTr
              key={`${campaign.platform}-${campaign.goal}-${index}-${campaign.name}`}
              className={cn(
                PLATFORM_ROWS[campaign.platform].tint,
                index === 0 && "border-t-2",
              )}
            >
              {index === 0 && (
                <td
                  rowSpan={group.campaigns.length}
                  className="bg-card px-2 py-2.5 align-top font-semibold"
                >
                  {group.title ?? "ללא יעד"}
                </td>
              )}
              <ReportNameCell
                name={campaign.name}
                on={campaign.on}
                mark={<PlatformMark platform={campaign.platform} />}
              />
              <PlatformFigureCells
                campaigns={[campaign]}
                format={formats[campaign.platform]}
              />
            </ReportTr>
          )),
        )}
        {(["google", "facebook"] as const).map((platform) => (
          <PlatformTotalRow
            key={platform}
            platform={platform}
            campaigns={shown.filter((row) => row.platform === platform)}
            format={formats[platform]}
          />
        ))}
      </ReportTable>
    </ReportSection>
  );
}

/** The platform's logo, named for screen readers. */
function PlatformMark({ platform }: { platform: Platform }) {
  const { label, icon } = PLATFORM_ROWS[platform];
  return (
    <span role="img" aria-label={label} title={label}>
      {getIntegrationIcon(icon)}
    </span>
  );
}

/** One platform's total over the campaigns shown; none without campaigns. */
function PlatformTotalRow({
  platform,
  campaigns,
  format,
}: {
  platform: Platform;
  campaigns: Array<PlatformCampaign>;
  format: GoogleAdsFormatters;
}) {
  if (campaigns.length === 0) {
    return null;
  }
  const { label, tint } = PLATFORM_ROWS[platform];
  return (
    <ReportTr className={cn("border-t-2 font-semibold", tint)}>
      <ReportTd colSpan={2}>סה״כ {label}</ReportTd>
      <PlatformFigureCells campaigns={campaigns} format={format} />
    </ReportTr>
  );
}
