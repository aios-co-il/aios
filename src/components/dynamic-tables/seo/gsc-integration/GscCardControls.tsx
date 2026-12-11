import { GscDateRangeSelect } from "./GscDateRangeSelect";
import { GscIntegrationSelect } from "./GscIntegrationSelect";
import { GscRefreshButton } from "./GscRefreshButton";
import { GscSitePicker } from "./GscSitePicker";
import type { GscIntegrationView } from "./useGscIntegration";

/** Account, date range and property pickers plus the refresh button. */
export function GscCardControls({ view }: { view: GscIntegrationView }) {
  const { props, choice, sites, queries, effectiveSiteUrl } = view;
  const showIntegrationSelector = props.showIntegrationSelector ?? true;
  const showDateRangeSelector = props.showDateRangeSelector ?? true;
  const fetching =
    queries.single.isFetching ||
    queries.multi.isFetching ||
    sites.isFetchingSites;
  return (
    <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
      {showIntegrationSelector && choice.gscIntegrations.length > 0 && (
        <GscIntegrationSelect
          integrations={choice.gscIntegrations}
          value={choice.gscIntegration?.id || ""}
          onSelect={(integrationId) => {
            view.setSelectedSite("");
            props.onIntegrationSelected?.(integrationId);
          }}
        />
      )}
      {showDateRangeSelector && (
        <GscDateRangeSelect
          value={view.effectiveDateRange}
          onChange={(next) => {
            view.setInternalDateRange(next);
            props.onDateRangeChange?.(next);
          }}
        />
      )}
      {sites.usableSites.length > 0 && (
        <GscSitePicker
          sites={sites.usableSites}
          value={effectiveSiteUrl}
          open={view.sitePopoverOpen}
          onOpenChange={view.setSitePopoverOpen}
          onPick={(siteUrl) => {
            view.setSelectedSite(siteUrl);
            view.updateSite.mutate(siteUrl);
            view.setSitePopoverOpen(false);
          }}
        />
      )}
      <GscRefreshButton
        onClick={view.refresh}
        disabled={!effectiveSiteUrl || fetching}
        spinning={fetching}
      />
    </div>
  );
}
