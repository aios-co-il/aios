/**
 * One keyword row from Ahrefs, Search Console or the tracked list. The rows
 * come from report JSON with many optional fields, so they stay loose.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- Ahrefs/GSC report rows carry many loosely typed fields
export type SeoKeyword = Record<string, any>;

/** Row actions for marking a keyword relevant or not; empty for share viewers. */
export interface KeywordMarkProps {
  onMarkRelevant?: (keyword: string) => void;
  onMarkIrrelevant?: (keyword: string) => void;
  /** Show "לא רלוונטי" even when the row is not dimmed. */
  showIrrelevantAction?: boolean;
}

/** Which change columns a keyword table shows. */
export interface KeywordColumnProps {
  show3Month?: boolean;
  showYearly?: boolean;
  showPrevMonth?: boolean;
  showGsc?: boolean;
}
