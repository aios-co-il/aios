import { EyeOff, Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { KeywordMarkProps, SeoKeyword } from "./seoKeyword";

/** The phrase cell: GSC and "not relevant?" badges and the mark buttons. */
export function KeywordNameCell({
  kw,
  dimmed,
  onMarkRelevant,
  onMarkIrrelevant,
  showIrrelevantAction,
}: KeywordMarkProps & { kw: SeoKeyword; dimmed?: boolean }) {
  return (
    <td className="p-3 font-medium text-right">
      <span className="inline-flex items-center gap-1.5 flex-wrap justify-end">
        {String(kw.keyword || "")}
        {kw._source === "gsc" && (
          <Badge
            variant="outline"
            className="text-[10px] px-1 py-0 font-normal text-muted-foreground"
          >
            GSC
          </Badge>
        )}
        {dimmed && (
          <Badge
            variant="outline"
            className="text-[10px] px-1 py-0 font-normal text-amber-700 border-amber-300"
          >
            לא רלוונטי?
          </Badge>
        )}
        {dimmed && onMarkRelevant && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-6 px-1.5 text-[11px] gap-1 text-primary"
            onClick={(e) => {
              e.stopPropagation();
              onMarkRelevant(String(kw.keyword || ""));
            }}
            title="סמן כרלוונטי והוסף למעקב המקומי"
          >
            <Plus className="h-3 w-3" />
            רלוונטי
          </Button>
        )}
        {(dimmed || showIrrelevantAction) && onMarkIrrelevant && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-6 px-1.5 text-[11px] gap-1 text-muted-foreground hover:text-amber-800"
            onClick={(e) => {
              e.stopPropagation();
              onMarkIrrelevant(String(kw.keyword || ""));
            }}
            title="סמן כלא רלוונטי והסתר מכל רשימות הביטויים"
          >
            <EyeOff className="h-3 w-3" />
            לא רלוונטי
          </Button>
        )}
      </span>
    </td>
  );
}
