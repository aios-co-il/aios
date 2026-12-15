import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";

interface LeadListFooterProps {
  isEmpty: boolean;
  searchQuery: string;
  onLoadMore?: () => void;
  hasMore: boolean;
  remainingCount: number;
  isLoadingMore: boolean;
  loadedCount?: number;
}

/** The empty-list notice (with an archive search link) and "load more". */
export function LeadListFooter({
  isEmpty,
  searchQuery,
  onLoadMore,
  hasMore,
  remainingCount,
  isLoadingMore,
  loadedCount,
}: LeadListFooterProps) {
  return (
    <>
      {isEmpty && (
        <div className="p-8 text-center text-muted-foreground text-sm space-y-2">
          <div>לא נמצאו לידים</div>
          {searchQuery.trim() && (
            <Button variant="link" size="sm" asChild className="h-auto p-0">
              <Link to="archive">חפש בארכיון</Link>
            </Button>
          )}
        </div>
      )}
      {hasMore && (
        <div className="p-3">
          <Button
            variant="outline"
            size="sm"
            className="w-full gap-2"
            onClick={onLoadMore}
            disabled={isLoadingMore}
          >
            {isLoadingMore
              ? "טוען..."
              : `טען עוד לידים${remainingCount > 0 ? ` (${remainingCount.toLocaleString()} נותרו)` : ""}`}
          </Button>
          {typeof loadedCount === "number" && loadedCount > 0 && (
            <p className="text-[11px] text-muted-foreground text-center mt-2">
              מוצגים {loadedCount.toLocaleString()} לידים
            </p>
          )}
        </div>
      )}
    </>
  );
}
