export type ModulePermission = string;

/** Modules that need an explicit `user_permissions` row (owners included). */
export const RESTRICTED_MODULES: Array<ModulePermission> = [
  "sales_dashboard",
  "leads",
  "sales_people",
  "integrations",
  "lead_integrations",
  "automations",
  "agents",
  "tenants",
  "menu_management",
  "fields_management",
  "branding",
  "manychat_settings",
  "green_api_settings",
  "manus_wa_settings",
  "chat_integrations",
  "accounting_integrations",
  "ai_support",
];

/** Management modules owners and team managers always see without a grant row. */
export const MANAGEMENT_ALWAYS_MODULES: Array<ModulePermission> = [
  "tenants",
  "menu_management",
  "fields_management",
  "ai_support",
  "automations",
  "agents",
];

export const ALWAYS_ACCESSIBLE_MODULES: Array<ModulePermission> = [
  "team_chat",
  "settings",
  "reports",
];
