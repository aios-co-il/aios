/** A client the SEO report dialog can pick, own-tenant or from a shared agency. */
export interface SeoReportClient {
  id: string;
  name: string;
  agency_id?: string | null;
  website?: string | null;
  is_seo_client?: boolean | null;
}

/** Headline Ahrefs numbers stored on a report. */
export interface SeoSnapshot {
  dr?: number | null;
  org_traffic?: number | null;
  org_keywords_top3?: number | null;
  org_keywords_top10?: number | null;
  org_keywords_total?: number | null;
  referring_domains?: number | null;
  backlinks_live?: number | null;
  backlinks_all_time?: number | null;
}

/** One organic keyword row of a report. */
export interface OrganicKeyword {
  keyword?: unknown;
  position?: number | null;
  position_prev_month?: number | null;
  traffic?: number | null;
  volume?: number | null;
  kd: number;
}

/** One month of organic traffic history. */
export interface TrafficPoint {
  date?: string | null;
  traffic?: number | null;
}

/** The JSON body of an ahrefs_reports row. */
export interface SeoReportData {
  domain?: string;
  project_name?: string;
  html?: string;
  snapshot?: SeoSnapshot;
  traffic_history?: unknown;
  organic_keywords?: unknown;
}

/** A stored ahrefs_reports row, as the dialog reads it. */
export interface AhrefsReportRow {
  id?: string;
  domain?: string | null;
  received_at: string;
  report_data?: SeoReportData | null;
}

/** An Ahrefs project from list-ahrefs-projects. */
export interface AhrefsProject {
  project_id: string;
  project_name: string;
  domain: string;
  url: string;
}

/** A GSC site listed on an integration's settings. */
export interface GscSiteOption {
  siteUrl?: string;
  permissionLevel?: string;
}

/** A GA property, either a bare id or an object from the GA admin API. */
export type GaPropertyOption =
  | string
  | {
      propertyId?: string;
      id?: string;
      property_id?: string;
      displayName?: string;
      name?: string;
    };

/** A GSC or GA connection the dialog can link to the report. */
export interface SeoIntegrationOption {
  id: string;
  name?: string | null;
  _isOwn?: boolean;
  settings?: {
    google_email?: string;
    available_sites?: unknown;
    available_properties?: unknown;
    available_property_ids?: unknown;
    properties?: unknown;
  } | null;
}
