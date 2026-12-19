import { getArray, getPath } from "../_shared/provider-json.ts";

/** Preserve the provider site projection returned to the settings page. */
export function projectSites(sitesData: unknown) {
  return getArray(sitesData, "siteEntry").map((site) => ({
    siteUrl: getPath(site, "siteUrl"),
    permissionLevel: getPath(site, "permissionLevel"),
  }));
}
