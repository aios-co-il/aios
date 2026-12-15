export const RETENTION_DAYS = 7;

// Alert anchor tenant (claude_notify_david's default tenant is MarketingCaptain;
// alerts rows anchor to DMM, David's main org)
export const DAVID_TENANT = "6ad8f321-25db-4a04-8e44-e57a7c8961b2";

export const CARMEN_TENANT =
  Deno.env.get("CURSOR_DEFAULT_TENANT_ID") ||
  "2dcdaac6-41bf-42cc-86bf-9a0b4b2e6019";
