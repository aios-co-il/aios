import type { KeyboardEvent, MouseEvent } from "react";
import { Filter } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

/** Props for {@link RelevanceFilterButton}. */
export interface RelevanceFilterButtonProps {
  canFilter: boolean;
  readOnly: boolean;
  active: boolean;
  irrelevantCount: number;
  onToggle: () => void;
  onReview: () => void;
}

/** The button's tooltip for share viewers, for a usable filter, and with nothing to filter by. */
function filterTitle(readOnly: boolean, canFilter: boolean): string {
  if (readOnly) {
    return "בקישור שיתוף ביטויים לא רלוונטיים מסוננים תמיד";
  }
  return canFilter
    ? "מסתיר ביטויים שלא קשורים לרשימת המעקב (לפי מילים משותפות)"
    : "אין ביטויים במעקב — אין על מה לבסס סינון";
}

/** The "filter irrelevant" toggle; its count badge opens the review dialog. */
export function RelevanceFilterButton({
  canFilter,
  readOnly,
  active,
  irrelevantCount,
  onToggle,
  onReview,
}: RelevanceFilterButtonProps) {
  /** Opens the review from the badge without toggling the filter. */
  function handleBadgeClick(e: MouseEvent) {
    e.stopPropagation();
    if (readOnly) {
      return;
    }
    onReview();
  }
  /** Opens the review on Enter or Space. */
  function handleBadgeKey(e: KeyboardEvent) {
    if (readOnly) {
      return;
    }
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      e.stopPropagation();
      onReview();
    }
  }
  return (
    <button
      type="button"
      disabled={!canFilter || readOnly}
      title={filterTitle(readOnly, canFilter)}
      onClick={() => {
        if (readOnly) {
          return;
        }
        onToggle();
      }}
      className={cn(
        "inline-flex items-center gap-1.5 px-2.5 h-7 text-xs font-medium rounded-md border transition-colors",
        active && canFilter
          ? "bg-primary text-primary-foreground border-primary"
          : "bg-background text-muted-foreground hover:bg-muted",
        (!canFilter || readOnly) && "opacity-50 cursor-not-allowed",
      )}
    >
      <Filter className="h-3.5 w-3.5" />
      סנן לא רלוונטיים
      {canFilter && irrelevantCount > 0 && (
        <Badge
          variant="secondary"
          role={readOnly ? undefined : "button"}
          tabIndex={readOnly ? undefined : 0}
          title={
            readOnly
              ? `${irrelevantCount} ביטויים מסוננים`
              : "פתח את רשימת הביטויים שסוננו — סמן רלוונטי / לא רלוונטי"
          }
          onClick={handleBadgeClick}
          onKeyDown={handleBadgeKey}
          className={cn(
            "text-[10px] h-4 px-1",
            !readOnly && "cursor-pointer hover:ring-1 hover:ring-offset-1",
            active ? "bg-primary-foreground/20 text-primary-foreground" : "",
          )}
        >
          {active ? `−${irrelevantCount}` : irrelevantCount}
        </Badge>
      )}
    </button>
  );
}
