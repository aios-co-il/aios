import type {
  CreateOrgShareSelection,
  ShareableResource,
  ShareableResourceKind,
} from "@/lib/createOrgSharing";

export const SECTION_LABELS: Record<ShareableResourceKind, string> = {
  integration: "חיבורים",
  social_page: "עמודי רשת חברתית",
  wordpress_site: "אתרי WordPress",
  crm_table: "טבלאות דוחות",
  automation: "אוטומציות",
};

export const SECTION_ORDER: Array<ShareableResourceKind> = [
  "integration",
  "social_page",
  "wordpress_site",
  "crm_table",
  "automation",
];

export function emptyCreateOrgSelection(): CreateOrgShareSelection {
  return {
    integration_ids: [],
    social_page_ids: [],
    wordpress_site_ids: [],
    crm_table_ids: [],
    automation_ids: [],
  };
}

export function selectionKey(
  kind: ShareableResourceKind,
): keyof CreateOrgShareSelection {
  switch (kind) {
    case "integration":
      return "integration_ids";
    case "social_page":
      return "social_page_ids";
    case "wordpress_site":
      return "wordpress_site_ids";
    case "crm_table":
      return "crm_table_ids";
    case "automation":
      return "automation_ids";
  }
}

export function groupShareableResources(
  resources: Array<ShareableResource>,
): Map<ShareableResourceKind, Array<ShareableResource>> {
  const groups = new Map<ShareableResourceKind, Array<ShareableResource>>();
  for (const kind of SECTION_ORDER) {
    groups.set(kind, []);
  }
  for (const resource of resources) {
    groups.get(resource.kind)?.push(resource);
  }
  return groups;
}
