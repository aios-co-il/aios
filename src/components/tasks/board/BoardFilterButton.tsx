import { Filter } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

interface BoardFilterButtonProps {
  activeFiltersCount: number;
  onClick: () => void;
  className: string;
  badgeClassName: string;
}

/** The filter icon button, with a badge counting the active filters. */
export function BoardFilterButton({
  activeFiltersCount,
  onClick,
  className,
  badgeClassName,
}: BoardFilterButtonProps) {
  return (
    <Button
      variant="outline"
      size="icon"
      onClick={onClick}
      className={className}
      aria-label="פילטרים"
    >
      <Filter className="h-4 w-4" />
      {activeFiltersCount > 0 && (
        <Badge variant="secondary" className={badgeClassName}>
          {activeFiltersCount}
        </Badge>
      )}
    </Button>
  );
}
