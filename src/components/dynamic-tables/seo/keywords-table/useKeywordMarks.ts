import { toast } from "sonner";
import { normalizeKeywordPhrase } from "@/lib/seoKeywordRelevance";
import type { KeywordMarkProps } from "./seoKeyword";

/** The relevance mark actions {@link useKeywordMarks} wraps. */
export interface KeywordMarkActions {
  markRelevant: (keyword: string) => void;
  markIrrelevant: (keyword: string) => void;
  readOnly: boolean;
}

/**
 * Mark handlers that skip read-only viewers and blank phrases and toast the
 * result, plus the row props: empty for read-only viewers.
 */
export function useKeywordMarks(
  { markRelevant, markIrrelevant, readOnly }: KeywordMarkActions,
  onMarkRelevant?: (keyword: string) => void,
) {
  /** Marks a phrase relevant (and tracked). */
  function handleMarkRelevant(keyword: string) {
    if (readOnly || !normalizeKeywordPhrase(keyword)) {
      return;
    }
    markRelevant(keyword);
    onMarkRelevant?.(keyword.trim());
    toast.success(`"${keyword.trim()}" סומן כרלוונטי ונוסף למעקב`);
  }

  /** Marks a phrase not relevant. */
  function handleMarkIrrelevant(keyword: string) {
    if (readOnly || !normalizeKeywordPhrase(keyword)) {
      return;
    }
    markIrrelevant(keyword);
    toast.success(`"${keyword.trim()}" סומן כלא רלוונטי`);
  }

  const markProps: KeywordMarkProps = readOnly
    ? {}
    : {
        onMarkRelevant: handleMarkRelevant,
        onMarkIrrelevant: handleMarkIrrelevant,
        showIrrelevantAction: true,
      };
  return { handleMarkRelevant, handleMarkIrrelevant, markProps };
}
