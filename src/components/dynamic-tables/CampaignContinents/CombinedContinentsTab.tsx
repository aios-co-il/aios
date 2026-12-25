import { useMemo } from "react";
import { ContinentTables } from "./CampaignContinentsTab";
import { ContinentSummaryTable } from "./ContinentSummaryTable";
import { combinedContinents } from "./combinedContinents";
import {
  continentAnchor,
  type FacebookContinentsInput,
  type GoogleContinentsInput,
} from "./continentInputs";
import { continentSections } from "./continentSections";
import { facebookContinentSections } from "./facebookContinentSections";
import type { ContinentsReportSettings } from "./continentsReportSettings";
import { platformCampaigns } from "./destinationGroups";
import { DestinationTable } from "./DestinationTable";
import { FacebookContinentTables } from "./FacebookContinentsTab";
import { useFacebookOnOf } from "./useFacebookOnOf";

type Props = {
  facebook: FacebookContinentsInput;
  google: GoogleContinentsInput;
  settings: ContinentsReportSettings;
};

/**
 * Facebook and Google Ads by continent on one page: a summary row per
 * continent with each platform's spend and results side by side, each in its
 * own currency and never added together, then each continent's Facebook
 * tables and Google tables, or one table that pairs both platforms by
 * destination for a dashboard set to it.
 */
export function CombinedContinentsTab({ facebook, google, settings }: Props) {
  const {
    campaigns: facebookCampaigns,
    records,
    tables,
    ...facebookFormat
  } = facebook;
  const { groupByDestination, movedDestinations } = settings;
  const { campaigns: googleCampaigns, ...googleFormat } = google;
  const continents = useMemo(
    () =>
      combinedContinents(
        facebookContinentSections(facebookCampaigns, movedDestinations),
        continentSections(googleCampaigns, movedDestinations),
      ),
    [facebookCampaigns, googleCampaigns, movedDestinations],
  );
  const onOf = useFacebookOnOf(records, tables);
  return (
    <div className="space-y-4">
      <ContinentSummaryTable
        groups={[
          { label: "Facebook", span: 2 },
          { label: "Google Ads", span: 2 },
        ]}
        headers={["הוצאה", "תוצאות", "הוצאה", "המרות"]}
        rows={continents.map(
          ({ continent, title, facebook: meta, google: ads }) => ({
            continent,
            title,
            cells: [
              meta ? facebookFormat.formatCurrency(meta.totals.spend) : "-",
              meta
                ? facebookFormat.formatNumber(
                    meta.totals.leads + meta.totals.purchases,
                  )
                : "-",
              ads ? googleFormat.formatCurrency(ads.totals.spend) : "-",
              ads ? googleFormat.formatNumber(ads.totals.conversions) : "-",
            ],
          }),
        )}
      />
      {continents.map((entry) => (
        <section
          key={entry.continent}
          id={continentAnchor(entry.continent)}
          className="space-y-4"
        >
          {groupByDestination ? (
            <DestinationTable
              title={entry.title}
              campaigns={platformCampaigns(entry, onOf)}
              formats={{ google: googleFormat, facebook: facebookFormat }}
            />
          ) : (
            <>
              <h3 className="border-t pt-4 text-lg font-bold">{entry.title}</h3>
              {entry.facebook && (
                <FacebookContinentTables
                  section={entry.facebook}
                  onOf={onOf}
                  {...facebookFormat}
                />
              )}
              {entry.google && (
                <ContinentTables
                  section={{
                    ...entry.google,
                    title: `${entry.title} - Google Ads`,
                  }}
                  anchored={false}
                  {...googleFormat}
                />
              )}
            </>
          )}
        </section>
      ))}
    </div>
  );
}
