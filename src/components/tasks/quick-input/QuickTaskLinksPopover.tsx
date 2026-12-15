import type { ReactNode } from "react";
import { ChevronDown, Link2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { LinksMenu } from "./LinksMenu";
import { LinksPanelContent } from "./LinksPanelContent";
import type { QuickTaskInputModel } from "./useQuickTaskInput";

interface QuickTaskLinksPopoverProps {
  model: QuickTaskInputModel;
  showClient: boolean;
  showCampaigner: boolean;
  reminder: ReactNode;
  disabled?: boolean;
}

/** The narrow layout: one "שייוך" button that opens every link in a menu. */
export function QuickTaskLinksPopover({
  model,
  showClient,
  showCampaigner,
  reminder,
  disabled,
}: QuickTaskLinksPopoverProps) {
  const { form, assignmentCount } = model;
  return (
    <Popover
      open={form.linksOpen}
      onOpenChange={(open) => {
        form.setLinksOpen(open);
        if (!open) {
          form.setLinksPanel("menu");
        }
      }}
    >
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className={cn(
            "h-8 w-full justify-between gap-1.5 text-xs min-w-0",
            assignmentCount > 0 && "border-primary/40 bg-primary/5",
          )}
        >
          <span className="inline-flex items-center gap-1.5 min-w-0">
            <Link2 className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">שייוך</span>
            {assignmentCount > 0 && (
              <span className="rounded-full bg-primary/15 px-1.5 text-[10px] font-bold leading-4">
                {assignmentCount}
              </span>
            )}
          </span>
          <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        className="w-[min(280px,calc(100vw-1.5rem))] p-2 z-50"
        align="start"
        collisionPadding={12}
      >
        {form.linksPanel === "menu" ? (
          <LinksMenu
            model={model}
            showClient={showClient}
            showCampaigner={showCampaigner}
            reminder={reminder}
          />
        ) : (
          <LinksPanelContent
            model={model}
            showClient={showClient}
            showCampaigner={showCampaigner}
            disabled={disabled}
          />
        )}
      </PopoverContent>
    </Popover>
  );
}
