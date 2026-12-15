import { CheckSquare, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

interface LeadListHeaderProps {
  isMobile: boolean;
  searchQuery: string;
  onSearchQueryChange?: (value: string) => void;
  multiSelectMode: boolean;
  onToggleMultiSelect: () => void;
  count: number;
}

/** Search box, multi-select switch and lead count above the list. */
export function LeadListHeader({
  isMobile,
  searchQuery,
  onSearchQueryChange,
  multiSelectMode,
  onToggleMultiSelect,
  count,
}: LeadListHeaderProps) {
  return (
    <div
      className={cn(
        "border-b bg-background/80 backdrop-blur-sm shrink-0",
        isMobile ? "p-2" : "p-3",
      )}
    >
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="חיפוש לפי שם, טלפון או חברה..."
            value={searchQuery}
            onChange={(e) => onSearchQueryChange?.(e.target.value)}
            className="pr-9 h-9 text-sm text-right"
          />
        </div>
        <Button
          variant={multiSelectMode ? "default" : "outline"}
          size="icon"
          className="h-9 w-9 shrink-0"
          onClick={onToggleMultiSelect}
          title={multiSelectMode ? "בטל בחירה" : "בחירה מרובה"}
        >
          <CheckSquare className="h-4 w-4" />
        </Button>
      </div>
      <div className="mt-2 text-xs text-muted-foreground text-center">
        {count} לידים
      </div>
    </div>
  );
}
