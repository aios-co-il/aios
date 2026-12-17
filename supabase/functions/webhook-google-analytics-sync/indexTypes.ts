export interface GoogleAnalyticsRecord {
  date?: string;
  source?: string;
  medium?: string;
  source_medium?: string;
  campaign?: string;
  sessions?: number;
  users?: number;
  new_users?: number;
  pageviews?: number;
  bounce_rate?: number;
  avg_session_duration?: number;
  pages_per_session?: number;
  // Top pages data
  page_path?: string;
  page_title?: string;
  // Additional metrics
  transactions?: number;
  revenue?: number;
  conversion_rate?: number;
}

export interface GaRecordData {
  date?: string;
  source_medium?: string;
  campaign?: string;
  sessions?: number;
  users?: number;
  new_users?: number;
  pageviews?: number;
  bounce_rate?: number;
  avg_session_duration?: number;
  pages_per_session?: number;
  page_path?: string;
  page_title?: string;
  transactions?: number;
  revenue?: number;
  conversion_rate?: number;
}
