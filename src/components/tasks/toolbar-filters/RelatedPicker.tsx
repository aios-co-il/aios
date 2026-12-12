import { useMemo, useState } from "react";
import { Building2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Command,
  CommandEmpty,
  CommandInput,
  CommandList,
} from "@/components/ui/command";
import { cn } from "@/lib/utils";
import type { TaskRelatedKind } from "@/lib/taskFilters";
import { PickerTabs, type PickerTab } from "./PickerTabs";
import {
  relatedButtonLabel,
  sortLeadsNewestFirst,
  type TaskRelatedPick,
  type ToolbarLead,
} from "./relatedLabels";
import {
  ClientItems,
  FixedRelatedItems,
  LeadItems,
} from "./RelatedPickerItems";

interface RelatedPickerProps {
  relatedKind: TaskRelatedKind;
  relatedId: string;
  relatedLabel: string;
  onRelatedChange: (value: TaskRelatedPick) => void;
  clientsList: Array<{ id: string; name: string }>;
  leadsList: Array<ToolbarLead>;
  stacked: boolean;
}

/** Filter by one client or lead: a searchable popover plus a clear button. */
export function RelatedPicker({
  relatedKind,
  relatedId,
  relatedLabel,
  onRelatedChange,
  clientsList,
  leadsList,
  stacked,
}: RelatedPickerProps) {
  const [relatedOpen, setRelatedOpen] = useState(false);
  const [pickerTab, setPickerTab] = useState<PickerTab>(
    relatedKind === "lead" ? "lead" : "client",
  );
  const sortedLeads = useMemo(
    () => sortLeadsNewestFirst(leadsList),
    [leadsList],
  );
  function pick(value: TaskRelatedPick) {
    onRelatedChange(value);
    setRelatedOpen(false);
  }
  const items = { relatedKind, relatedId, onPick: pick };

  return (
    <div className={cn("flex items-center", stacked && "w-full")}>
      <Popover
        open={relatedOpen}
        onOpenChange={(open) => {
          setRelatedOpen(open);
          if (open) {
            setPickerTab(relatedKind === "lead" ? "lead" : "client");
          }
        }}
      >
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            className={cn(
              "justify-start text-xs bg-card font-normal gap-1 px-2",
              stacked
                ? "h-10 flex-1 min-w-0"
                : "h-8 min-w-[118px] max-w-[160px]",
              relatedKind === "all" && "text-muted-foreground",
            )}
          >
            <Building2 className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">
              {relatedButtonLabel(relatedKind, relatedLabel)}
            </span>
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-[320px] p-0" align="start" dir="rtl">
          <PickerTabs tab={pickerTab} onChange={setPickerTab} />
          <Command>
            <CommandInput
              placeholder={
                pickerTab === "client"
                  ? "חיפוש לקוח לפי שם..."
                  : "חיפוש ליד לפי שם..."
              }
            />
            <CommandList>
              <CommandEmpty>לא נמצאו תוצאות</CommandEmpty>
              <FixedRelatedItems {...items} />
              {pickerTab === "client" ? (
                <ClientItems {...items} clients={clientsList} />
              ) : (
                <LeadItems {...items} leads={sortedLeads} />
              )}
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
      {relatedKind !== "all" && (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-8 w-8 shrink-0"
          aria-label="נקה לקוח או ליד"
          onClick={() =>
            onRelatedChange({
              relatedKind: "all",
              relatedId: "",
              relatedLabel: "",
            })
          }
        >
          <X className="h-3.5 w-3.5" />
        </Button>
      )}
    </div>
  );
}
