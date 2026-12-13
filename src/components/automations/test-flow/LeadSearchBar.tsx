import { CheckSquare, Search, Square } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface LeadSearchBarProps {
  searchQuery: string;
  onSearchChange: (query: string) => void;
  shownCount: number;
  selectedCount: number;
  onToggleAll: () => void;
}

/** Search box, select/clear all, and the shown and selected counts. */
export function LeadSearchBar({
  searchQuery,
  onSearchChange,
  shownCount,
  selectedCount,
  onToggleAll,
}: LeadSearchBarProps) {
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="absolute right-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="חיפוש לפי שם, טלפון, אימייל..."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            className="pr-9 text-right"
          />
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={onToggleAll}
          className="shrink-0 gap-1.5"
        >
          {selectedCount === shownCount && shownCount > 0 ? (
            <>
              <Square className="h-3.5 w-3.5" /> בטל הכל
            </>
          ) : (
            <>
              <CheckSquare className="h-3.5 w-3.5" /> בחר הכל
            </>
          )}
        </Button>
      </div>

      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <Badge variant="secondary" className="text-xs">
          {shownCount} לידים
        </Badge>
        {selectedCount > 0 && (
          <Badge className="text-xs">{selectedCount} נבחרו</Badge>
        )}
      </div>
    </div>
  );
}
