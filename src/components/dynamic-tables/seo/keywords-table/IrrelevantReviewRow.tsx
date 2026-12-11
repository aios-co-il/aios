import { EyeOff, Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { SeoKeyword } from "./seoKeyword";

/** One filtered phrase in the review dialog, with its mark buttons. */
export function IrrelevantReviewRow({
  kw,
  manual,
  onMarkRelevant,
  onMarkIrrelevant,
}: {
  kw: SeoKeyword;
  /** Hidden by a manual mark rather than the automatic filter. */
  manual: boolean;
  onMarkRelevant: (keyword: string) => void;
  onMarkIrrelevant: (keyword: string) => void;
}) {
  const phrase = String(kw.keyword || "");
  return (
    <div className="flex items-center justify-between gap-2 rounded-md border px-3 py-2 text-sm">
      <div className="min-w-0 text-right">
        <div className="font-medium truncate">{phrase}</div>
        <div className="text-xs text-muted-foreground flex items-center gap-2 justify-end mt-0.5">
          {kw.position != null && <span>מיקום {kw.position}</span>}
          {manual ? (
            <Badge
              variant="outline"
              className="text-[10px] h-4 px-1 text-amber-700 border-amber-300"
            >
              הוסתר ידנית
            </Badge>
          ) : (
            <Badge variant="outline" className="text-[10px] h-4 px-1">
              אוטומטי
            </Badge>
          )}
        </div>
      </div>
      <div className="flex items-center gap-1 shrink-0">
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-7 text-xs gap-1"
          onClick={() => onMarkRelevant(phrase)}
        >
          <Plus className="h-3 w-3" />
          רלוונטי
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-7 text-xs gap-1 text-muted-foreground"
          onClick={() => onMarkIrrelevant(phrase)}
        >
          <EyeOff className="h-3 w-3" />
          לא רלוונטי
        </Button>
      </div>
    </div>
  );
}
