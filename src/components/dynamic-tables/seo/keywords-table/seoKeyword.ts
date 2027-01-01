/** A keyword observed in an Ahrefs report, Search Console or a tracked list. */
export type SeoKeyword = {
  keyword?: string;
  position?: string | number | null;
  position_prev_month?: string | number | null;
  position_3month?: string | number | null;
  position_yearly?: string | number | null;
  ahrefs_position?: string | number | null;
  traffic?: string | number | null;
  volume?: string | number | null;
  kd?: string | number | null;
  cpc?: string | number | null;
  url?: string | null;
  gsc_clicks?: number | null;
  gsc_impressions?: number | null;
  gsc_ctr?: number | null;
  gsc_position?: string | number | null;
  _position_source?: string;
  _source?: string;
  _local_tracked?: boolean;
};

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
