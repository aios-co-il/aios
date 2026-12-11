export type ShareableResourceKind =
  "integration" | "social_page" | "wordpress_site" | "crm_table" | "automation";

export interface ShareableResource {
  id: string;
  kind: ShareableResourceKind;
  label: string;
  subtitle?: string;
  clientRelated: boolean;
}

export interface CreateOrgShareSelection {
  integration_ids: Array<string>;
  social_page_ids: Array<string>;
  wordpress_site_ids: Array<string>;
  crm_table_ids: Array<string>;
  automation_ids: Array<string>;
}
