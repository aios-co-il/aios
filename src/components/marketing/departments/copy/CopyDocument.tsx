import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Badge } from "@/components/ui/badge";
import { ChevronDown } from "lucide-react";
import { CopyEditor } from "./CopyEditor";
import type { CopyItem } from "./types";

/** Collapsible full copy document, editable in place. */
export function CopyDocument({
  selected,
  tenantId,
  defaultOpen,
  onSaved,
}: {
  selected: CopyItem;
  tenantId: string;
  defaultOpen: boolean;
  onSaved: () => Promise<void>;
}) {
  return (
    <Collapsible defaultOpen={defaultOpen}>
      <div className="overflow-hidden rounded-2xl border bg-background shadow-sm">
        <CollapsibleTrigger className="flex w-full items-center justify-between border-b px-4 py-2 text-[11px] text-muted-foreground hover:bg-muted/30">
          <span>מסמך קופי מלא — ניתן לערוך ישירות</span>
          <span className="flex items-center gap-2">
            <Badge variant="outline" className="font-normal">
              כרמן · קופירייטר
            </Badge>
            <ChevronDown className="h-3.5 w-3.5 opacity-60" />
          </span>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <CopyEditor
            key={`${selected.id}-${selected.updated_at}`}
            item={selected}
            tenantId={tenantId}
            onSaved={onSaved}
          />
        </CollapsibleContent>
      </div>
    </Collapsible>
  );
}
