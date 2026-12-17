import type { Tables } from "../_shared/database.types.ts";

export type MonitoredTable = Pick<
  Tables<"crm_tables">,
  "id" | "name" | "tenant_id" | "integration_settings"
>;
