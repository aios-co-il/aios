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
          aria-expanded={open}
          aria-label="סינון לפי קמפיין"
          dir="rtl"
          className="h-9 w-auto min-w-[12rem] max-w-xs justify-between bg-background font-normal"
        >
          <span className="truncate">{selectedName}</span>
          <ChevronsUpDown className="opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-72 p-0" align="start" dir="rtl">
        <Command filter={matchesCampaignName}>
          <CommandInput placeholder="חיפוש קמפיין..." />
          <CommandList>
            <CommandEmpty>לא נמצא קמפיין</CommandEmpty>
            <CommandGroup>
              <CommandItem
                value="__all_campaigns__"
                keywords={[ALL_CAMPAIGNS_LABEL]}
                onSelect={() => choose(null)}
              >
                <CheckMark shown={value === null} />
                {ALL_CAMPAIGNS_LABEL}
              </CommandItem>
              {campaigns.map((campaign) => (
                <CommandItem
                  key={campaign.key}
                  value={campaign.key}
                  keywords={[campaign.name]}
                  onSelect={() => choose(campaign.key)}
                >
                  <CheckMark shown={value === campaign.key} />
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

/** The tick beside the chosen row; hidden rows keep its space for alignment. */
function CheckMark({ shown }: { shown: boolean }) {
  return (
    <Check className={cn("h-4 w-4", shown ? "opacity-100" : "opacity-0")} />
  );
}
