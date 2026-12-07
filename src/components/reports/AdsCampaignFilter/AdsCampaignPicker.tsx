import { useState } from "react";
import { Check, ChevronsUpDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import type { AdsCampaignFilterControl } from "./useAdsCampaignFilter";

const ALL_CAMPAIGNS_LABEL = "כל הקמפיינים";

/** The all-campaigns row's cmdk value: non-empty and never a campaign key. */
const ALL_CAMPAIGNS_VALUE = "__all_campaigns__";

/**
 * Narrows the ad set and ad tabs to one campaign, searchable by name so long
 * campaign lists need no scrolling. Shown only when there is more than one
 * campaign to choose from.
 */
export function AdsCampaignPicker({
  campaigns,
  value,
  onChange,
}: AdsCampaignFilterControl) {
  const [open, setOpen] = useState(false);

  if (campaigns.length < 2) {
    return null;
  }

  const selectedName =
    campaigns.find((campaign) => campaign.key === value)?.name ??
    ALL_CAMPAIGNS_LABEL;

  function choose(campaignKey: string | null) {
    onChange(campaignKey);
    setOpen(false);
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-label="סינון לפי קמפיין"
          dir="rtl"
          className="h-9 w-auto min-w-[12rem] max-w-xs justify-between bg-background font-normal"
        >
          <span className="truncate">{selectedName}</span>
          <ChevronsUpDown className="opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="p-0" align="start" dir="rtl">
        <Command
          filter={matchesCampaignName}
          defaultValue={value ?? ALL_CAMPAIGNS_VALUE}
        >
          <CommandInput placeholder="חיפוש קמפיין..." />
          <CommandList>
            <CommandEmpty>לא נמצא קמפיין</CommandEmpty>
            <CommandGroup>
              <CommandItem
                value={ALL_CAMPAIGNS_VALUE}
                keywords={[ALL_CAMPAIGNS_LABEL]}
                onSelect={() => choose(null)}
              >
                <Check className={checkClass(value === null)} />
                {ALL_CAMPAIGNS_LABEL}
              </CommandItem>
              {campaigns.map((campaign) => (
                <CommandItem
                  key={campaign.key}
                  value={campaign.key}
                  keywords={[campaign.name]}
                  onSelect={() => choose(campaign.key)}
                >
                  <Check className={checkClass(value === campaign.key)} />
                  <span className="truncate">{campaign.name}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

/**
 * cmdk ranks fuzzily on the item value by default; campaigns are keyed by id,
 * so match the typed text as a plain substring of the name instead.
 */
function matchesCampaignName(
  _value: string,
  search: string,
  keywords: Array<string> = [],
): number {
  const query = search.trim().toLowerCase();

  return keywords.some((name) => name.toLowerCase().includes(query)) ? 1 : 0;
}

/** The tick's classes; an unpicked row keeps its space so names align. */
function checkClass(shown: boolean): string {
  return cn("me-2 h-4 w-4", shown ? "opacity-100" : "opacity-0");
}
