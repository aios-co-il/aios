import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Previous and next page, the page number and Gmail's estimate of matching messages. */
export function GmailPagination({
  currentPage,
  totalPages,
  totalEstimate,
  hasNext,
  onPrev,
  onNext,
}: {
  currentPage: number;
  totalPages: number;
  totalEstimate: number;
  hasNext: boolean;
  onPrev: () => void;
  onNext: () => void;
}) {
  return (
    <div className="flex items-center justify-between px-4 py-2 border-t bg-muted/20">
      <Button
        variant="ghost"
        size="sm"
        className="h-8"
        onClick={onPrev}
        disabled={currentPage <= 1}
      >
        <ChevronRight className="h-4 w-4 me-1" />
        הקודם
      </Button>
      <div className="flex flex-col items-center gap-0.5">
        <span className="text-xs text-muted-foreground">
          עמוד {currentPage} מתוך {totalPages}
        </span>
        {totalEstimate > 0 && (
          <span className="text-[10px] text-muted-foreground/70">
            נמצאו כ-{totalEstimate} אימיילים
          </span>
        )}
      </div>
      <Button
        variant="ghost"
        size="sm"
        className="h-8"
        onClick={onNext}
        disabled={!hasNext}
      >
        הבא
        <ChevronLeft className="h-4 w-4 ms-1" />
      </Button>
    </div>
  );
}
