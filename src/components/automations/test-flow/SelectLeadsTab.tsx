import { Loader2, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DateRangeField } from "./DateRangeField";
import { LeadParamsPreview } from "./LeadParamsPreview";
import { LeadPickList } from "./LeadPickList";
import { LeadSearchBar } from "./LeadSearchBar";
import type { DateRange, TestLead } from "./types";

interface SelectLeadsTabProps {
  dateRange: DateRange;
  onDateRangeChange: (range: DateRange) => void;
  customFrom: Date | undefined;
  onCustomFromChange: (date: Date | undefined) => void;
  customTo: Date | undefined;
  onCustomToChange: (date: Date | undefined) => void;
  canPullFacebook: boolean;
  isPullingFacebook: boolean;
  onPullFacebook: () => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  leadsLoading: boolean;
  allLeads: Array<TestLead>;
  shownLeads: Array<TestLead>;
  selectedIds: Set<string>;
  onToggleLead: (id: string) => void;
  onToggleAll: () => void;
  showFormBadge: boolean;
}

/** Picking leads: date range, Facebook pull, search, list and a preview. */
export function SelectLeadsTab(props: SelectLeadsTabProps) {
  const singleId =
    props.selectedIds.size === 1 ? Array.from(props.selectedIds)[0] : null;
  const singleLead = singleId
    ? props.allLeads.find((l) => l.id === singleId)
    : undefined;
  return (
    <>
      <DateRangeField
        dateRange={props.dateRange}
        onDateRangeChange={props.onDateRangeChange}
        customFrom={props.customFrom}
        onCustomFromChange={props.onCustomFromChange}
        customTo={props.customTo}
        onCustomToChange={props.onCustomToChange}
      />
      {props.canPullFacebook && (
        <Button
          variant="outline"
          size="sm"
          className="w-full gap-2"
          onClick={props.onPullFacebook}
          disabled={props.isPullingFacebook}
        >
          {props.isPullingFacebook ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Search className="h-4 w-4" />
          )}
          משוך לידים מפייסבוק עכשיו
        </Button>
      )}
      <LeadSearchBar
        searchQuery={props.searchQuery}
        onSearchChange={props.onSearchChange}
        shownCount={props.shownLeads.length}
        selectedCount={props.selectedIds.size}
        onToggleAll={props.onToggleAll}
      />
      <LeadPickList
        loading={props.leadsLoading}
        leads={props.shownLeads}
        selectedIds={props.selectedIds}
        onToggle={props.onToggleLead}
        showFormBadge={props.showFormBadge}
      />
      {singleLead && <LeadParamsPreview lead={singleLead} />}
    </>
  );
}
