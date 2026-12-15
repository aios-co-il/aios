import type { ReactNode } from "react";
import { Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  MultiSelectOptions,
  type MultiSelectOption,
} from "./MultiSelectOptions";
import { ClearSelectionButton } from "./ClearSelectionButton";
import type { PickerState } from "./usePickerState";

interface MultiSelectFilterProps {
  label: string;
  /** Shown beside the label, such as the show/hide switch. */
  headerExtra?: ReactNode;
  summary: string;
  selected: Array<string>;
  picker: PickerState;
  searchPlaceholder: string;
  noneLabel?: string;
  options: Array<MultiSelectOption>;
  emptyText: string;
  onToggle: (id: string) => void;
  onClear: () => void;
}

/** One multi-select lead filter: a summary button opening a searchable checkbox list. */
export function MultiSelectFilter({
  label,
  headerExtra,
  summary,
  selected,
  picker,
  searchPlaceholder,
  noneLabel,
  options,
  emptyText,
  onToggle,
  onClear,
}: MultiSelectFilterProps) {
  return (
    <div className="space-y-2">
      {headerExtra ? (
        <div className="flex items-center justify-between gap-2">
          <Label>{label}</Label>
          {headerExtra}
        </div>
      ) : (
        <Label>{label}</Label>
      )}
      <Popover open={picker.open} onOpenChange={picker.setOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            role="combobox"
            className="w-full justify-between font-normal"
          >
            <span className="truncate">{summary}</span>
            {selected.length > 0 && (
              <Badge variant="secondary" className="mr-2 shrink-0">
                {selected.length}
              </Badge>
            )}
          </Button>
        </PopoverTrigger>
        <PopoverContent
          className="w-[300px] p-0 bg-popover z-[200]"
          align="start"
        >
          <div className="p-2 border-b">
            <div className="relative">
              <Search className="absolute right-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder={searchPlaceholder}
                value={picker.search}
                onChange={(e) => picker.setSearch(e.target.value)}
                className="pr-9"
              />
            </div>
          </div>
          <MultiSelectOptions
            selected={selected}
            noneLabel={noneLabel}
            options={options}
            emptyText={emptyText}
            onToggle={onToggle}
          />
          {selected.length > 0 && <ClearSelectionButton onClear={onClear} />}
        </PopoverContent>
      </Popover>
    </div>
  );
}
