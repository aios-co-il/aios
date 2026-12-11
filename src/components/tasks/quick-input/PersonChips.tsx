import { Megaphone, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { chipClass } from "./chipClass";
import { OptionCommand } from "./OptionCommand";
import type { QuickTaskInputModel } from "./useQuickTaskInput";

interface PersonChipsProps {
  model: QuickTaskInputModel;
  showClient: boolean;
  showCampaigner: boolean;
}

/** The client and campaigner chips of the wide layout. */
export function PersonChips({
  model,
  showClient,
  showCampaigner,
}: PersonChipsProps) {
  const { form, effectiveCampaignerId } = model;
  return (
    <>
      {showClient && (
        <Popover open={form.clientOpen} onOpenChange={form.setClientOpen}>
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className={cn(chipClass(Boolean(form.clientId)), "max-w-[140px]")}
            >
              <Users className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">
                {model.selectedClientName || "שייך לקוח"}
              </span>
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-[220px] p-0 z-50" align="start">
            <OptionCommand
              placeholder="חיפוש לקוח..."
              noneLabel="ללא לקוח"
              search={form.clientSearch}
              onSearch={form.setClientSearch}
              selectedId={form.clientId}
              items={model.filteredClients}
              onSelect={(id) => {
                form.setClientId(id);
                form.setClientOpen(false);
              }}
            />
          </PopoverContent>
        </Popover>
      )}
      {showCampaigner && (
        <Popover
          open={form.campaignerOpen}
          onOpenChange={form.setCampaignerOpen}
        >
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className={cn(
                chipClass(Boolean(effectiveCampaignerId)),
                "max-w-[140px]",
              )}
            >
              <Megaphone className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">
                {model.selectedCampaignerName || "שייך קמפיינר"}
              </span>
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-[220px] p-0 z-50" align="start">
            <OptionCommand
              placeholder="חיפוש קמפיינר..."
              noneLabel="ללא קמפיינר"
              search={form.campaignerSearch}
              onSearch={form.setCampaignerSearch}
              selectedId={effectiveCampaignerId}
              items={model.filteredCampaigners}
              onSelect={(id) => {
                form.setCampaignerId(id);
                form.setCampaignerOpen(false);
              }}
            />
          </PopoverContent>
        </Popover>
      )}
    </>
  );
}
