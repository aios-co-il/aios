import {
  ALWAYS_ACCESSIBLE_MODULES,
  MANAGEMENT_ALWAYS_MODULES,
  RESTRICTED_MODULES,
  type ModulePermission,
} from "./user-permission-modules";

export function evaluateModulePermission(
  module: ModulePermission,
  ctx: {
    isCampaigner: boolean;
    hasManagementAccess: boolean;
    permissions: Record<string, boolean> | null;
    hasAnyPermissions: boolean;
  },
): boolean {
  const { isCampaigner, hasManagementAccess, permissions, hasAnyPermissions } =
    ctx;

  if (hasManagementAccess && MANAGEMENT_ALWAYS_MODULES.includes(module)) {
    return true;
  }

  if (RESTRICTED_MODULES.includes(module)) {
    if (module === "integrations") {
      return (
        permissions?.integrations === true ||
        permissions?.lead_integrations === true
      );
    }
    return permissions?.[module] === true;
  }

  if (isCampaigner && module === "crm_dashboard") {
    return true;
  }

  if (ALWAYS_ACCESSIBLE_MODULES.includes(module)) {
    return true;
  }

  if (!hasAnyPermissions) {
    return hasManagementAccess;
  }

  if (hasManagementAccess && !RESTRICTED_MODULES.includes(module)) {
    return true;
  }

  return permissions?.[module] === true;
}
