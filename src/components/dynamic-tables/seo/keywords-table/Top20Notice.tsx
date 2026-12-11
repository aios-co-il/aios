import { Button } from "@/components/ui/button";

/** The note above Top 20 while auto-filtered rows are shown for review. */
export function Top20Notice({ onReview }: { onReview: () => void }) {
  return (
    <div className="px-3 py-2 text-xs text-amber-800 bg-amber-50 border-b border-amber-100 flex items-center justify-between gap-2 flex-wrap">
      <span>
        מוצגים גם ביטויים שסוננו אוטומטית — לחץ &quot;רלוונטי&quot; / &quot;לא
        רלוונטי&quot;. ביטויים שסומנו ידנית כלא רלוונטיים נשארים מוסתרים.
      </span>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="h-7 text-xs"
        onClick={onReview}
      >
        סקור מסוננים
      </Button>
    </div>
  );
}
