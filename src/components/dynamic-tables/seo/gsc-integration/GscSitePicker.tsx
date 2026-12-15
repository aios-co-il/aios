import { Check, ChevronsUpDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Command,
  CommandInput,
  CommandList,
  CommandEmpty,
  CommandGroup,
  CommandItem,
} from "@/components/ui/command";
import { cn } from "@/lib/utils";
import type { GscSite } from "./gscTypes";

/** Property URL without the sc-domain: or https:// prefix. */
function siteLabel(siteUrl: string): string {
  return siteUrl.replace("sc-domain:", "").replace("https://", "");
}

/** Searchable picker of the Search Console property to read. */
export function GscSitePicker({
  sites,
  value,
  open,
  onOpenChange,
  onPick,
}: {
  sites: Array<GscSite>;
  value: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onPick: (siteUrl: string) => void;
}) {
  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          className="h-7 text-xs w-full min-w-0 sm:w-[220px] justify-between"
        >
          {value ? siteLabel(value) : "בחר נכס Search Console"}
          <ChevronsUpDown className="ml-2 h-3 w-3 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[260px] p-0" align="start">
        <Command>
          <CommandInput placeholder="חפש נכס..." className="h-8 text-xs" />
          <CommandList>
            <CommandEmpty>לא נמצאו נכסים</CommandEmpty>
            <CommandGroup>
              {sites.map((site) => (
                <CommandItem
                  key={site.siteUrl}
                  value={siteLabel(site.siteUrl)}
                  onSelect={() => onPick(site.siteUrl)}
                  className="text-xs"
                >
                  <Check
                    className={cn(
                      "mr-2 h-3 w-3",
                      value === site.siteUrl ? "opacity-100" : "opacity-0",
                    )}
                  />
                  {siteLabel(site.siteUrl)}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
