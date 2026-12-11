export type PublishingSite = {
  id: string;
  site_key: string;
  name: string;
  destination_type: "pbn" | "wordpress" | "custom_api";
  client_id: string | null;
  connection_id: string | null;
  base_url: string | null;
  categories: Array<string>;
  status: string;
  is_hidden: boolean;
};

export type WordPressSite = {
  id: string;
  site_url: string;
  site_name: string | null;
  client_id: string | null;
  is_active: boolean;
};

export type PublishingFaqItem = { question?: string; answer?: string };

export type PublishingInfographicItem = {
  value?: string;
  label?: string;
  description?: string;
};

export type PublishingArticle = {
  id: string;
  client_id: string | null;
  customer_name: string | null;
  primary_keyword: string;
  proposed_topic: string | null;
  target_url: string | null;
  anchor_text: string | null;
  category: string | null;
  status: string;
  site_id: string | null;
  slug: string | null;
  live_url: string | null;
  published_at: string | null;
  source_month: string | null;
  source_sheet: string | null;
  source_row: number | null;
  title: string | null;
  excerpt: string | null;
  content: Array<string>;
  hero_image_url: string | null;
  inline_image_url: string | null;
  image_alt: string | null;
  faq: Array<PublishingFaqItem>;
  infographic: {
    title?: string;
    items?: Array<PublishingInfographicItem>;
  } | null;
  updated_at: string;
};

export type ImportRow = {
  customerName: string;
  primaryKeyword: string;
  topic: string;
  targetUrl: string;
  siteKey: string;
  category: string;
  sheetName: string;
  rowNumber: number;
  sourceMonth: string;
  errors: Array<string>;
};

export type ClientOption = { id: string; name: string };

export type VercelProject = {
  id: string;
  name: string;
  framework: string | null;
  updated_at?: number;
  domains: Array<{ name: string; verified: boolean }>;
  deployment: {
    id: string;
    url: string;
    state: string;
    created_at: number;
  } | null;
};

export type ArticleStatusFilter = "all" | "published" | "unpublished";
