import type {
  CreateOrgShareSelection,
  ShareableResource,
  ShareableResourceKind,
} from "./shareableTypes";

/** Preselect every resource that belongs to the client. */
export function defaultSelectionFromResources(
  resources: Array<ShareableResource>,
): CreateOrgShareSelection {
  /** Ids of the client's resources of one kind. */
  function pick(kind: ShareableResourceKind) {
    return resources
      .filter((r) => r.kind === kind && r.clientRelated)
      .map((r) => r.id);
  }

  return {
    integration_ids: pick("integration"),
    social_page_ids: pick("social_page"),
    wordpress_site_ids: pick("wordpress_site"),
    crm_table_ids: pick("crm_table"),
    automation_ids: pick("automation"),
  };
}

/** One-click preset: client integrations, pages and report tables; no automations. */
export function quickShareSelectionFromResources(
  resources: Array<ShareableResource>,
): CreateOrgShareSelection {
  const full = defaultSelectionFromResources(resources);
  return {
    ...full,
    automation_ids: [],
    wordpress_site_ids: full.wordpress_site_ids,
  };
}

/** How many resources the selection shares. */
export function countSelection(selection: CreateOrgShareSelection) {
  return (
    selection.integration_ids.length +
    selection.social_page_ids.length +
    selection.wordpress_site_ids.length +
    selection.crm_table_ids.length +
    selection.automation_ids.length
  );
}
