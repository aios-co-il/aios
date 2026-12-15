import { EyeOff } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { KeywordLangToggle } from "./KeywordLangToggle";
import type { LangFilter } from "./keywordLang";
import {
  RelevanceFilterButton,
  type RelevanceFilterButtonProps,
} from "./RelevanceFilterButton";

/** Props for {@link KeywordsToolbar}. */
export interface KeywordsToolbarProps extends RelevanceFilterButtonProps {
  langFilter: LangFilter;
  langCounts: Record<LangFilter, number>;
  onLangChange: (next: LangFilter) => void;
  manuallyHiddenCount: number;
  trackedCount: number;
  organicCount: number;
  gscOnlyCount: number;
}

/** The card header controls: language, relevance filter, hidden marks and list counts. */
export function KeywordsToolbar({
  langFilter,
  langCounts,
  onLangChange,
  manuallyHiddenCount,
  trackedCount,
  organicCount,
  gscOnlyCount,
  ...filterProps
}: KeywordsToolbarProps) {
  const { readOnly, onReview } = filterProps;
  return (
    <div className="flex gap-2 items-center flex-wrap">
      <KeywordLangToggle
        value={langFilter}
        counts={langCounts}
        onChange={onLangChange}
      />
      <RelevanceFilterButton {...filterProps} />
      {manuallyHiddenCount > 0 && !readOnly && (
        <button
          type="button"
          onClick={onReview}
          className="inline-flex items-center gap-1 px-2 h-7 text-xs rounded-md border bg-background text-muted-foreground hover:bg-muted"
          title="ביטויים שסימנת ידנית כלא רלוונטיים"
        >
          <EyeOff className="h-3.5 w-3.5" />
          מוסתרים ({manuallyHiddenCount})
        </button>
      )}
      {manuallyHiddenCount > 0 && readOnly && (
        <Badge variant="outline" className="text-xs gap-1">
          <EyeOff className="h-3 w-3" />
          מוסתרים ({manuallyHiddenCount})
        </Badge>
      )}
      <Badge
        variant={trackedCount > 0 ? "default" : "outline"}
        className="text-xs"
      >
        🎯 {trackedCount} במעקב
      </Badge>
      <Badge variant="outline" className="text-xs">
        {organicCount} אורגניות
      </Badge>
      {gscOnlyCount > 0 && (
        <Badge
          variant="outline"
          className="text-xs border-blue-300 text-blue-600"
        >
          🔍 {gscOnlyCount} GSC בלבד
        </Badge>
      )}
    </div>
  );
}
