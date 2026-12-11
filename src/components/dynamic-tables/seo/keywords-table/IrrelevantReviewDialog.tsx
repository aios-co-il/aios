import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { IrrelevantReviewRow } from "./IrrelevantReviewRow";
import { keywordKey } from "./keywordLists";
import type { SeoKeyword } from "./seoKeyword";

/** Props for {@link IrrelevantReviewDialog}. */
export interface IrrelevantReviewDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  irrelevantKeywords: Array<SeoKeyword>;
  forceIrrelevantSet: Set<string>;
  onMarkRelevant: (keyword: string) => void;
  onMarkIrrelevant: (keyword: string) => void;
}

/** The phrases filtered from every list, to mark relevant again or hide for good. */
export function IrrelevantReviewDialog({
  open,
  onOpenChange,
  irrelevantKeywords,
  forceIrrelevantSet,
  onMarkRelevant,
  onMarkIrrelevant,
}: IrrelevantReviewDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-w-xl max-h-[80vh] overflow-hidden flex flex-col"
        dir="rtl"
      >
        <DialogHeader>
          <DialogTitle>ביטויים שסוננו מכל הרשימות</DialogTitle>
          <DialogDescription>
            סמן &quot;רלוונטי&quot; כדי להחזיר למעקב, או &quot;לא רלוונטי&quot;
            כדי להסתיר באופן קבוע גם בקישורי שיתוף.
          </DialogDescription>
        </DialogHeader>
        <div className="overflow-y-auto flex-1 -mx-1 px-1 space-y-1">
          {irrelevantKeywords.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">
              אין ביטויים מסוננים כרגע
            </p>
          ) : (
            irrelevantKeywords.map((kw, idx) => {
              const key = keywordKey(kw);
              return (
                <IrrelevantReviewRow
                  key={`${key}-${idx}`}
                  kw={kw}
                  manual={forceIrrelevantSet.has(key)}
                  onMarkRelevant={onMarkRelevant}
                  onMarkIrrelevant={onMarkIrrelevant}
                />
              );
            })
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
