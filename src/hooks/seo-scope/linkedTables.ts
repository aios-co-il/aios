import { z } from "zod";
import type { Tables } from "@/integrations/supabase/types";
import { withSeoTableSettings } from "./tableSettings";

/** Keep the client's tables and its explicitly saved Analytics/Search Console links. */
export function pickLinkedSeoTables(
  all: Array<SeoCrmTableRow>,
  seoTable: {
    integration_settings: Tables<"crm_tables">["integration_settings"];
  } | null,
  clientId: string,
) {
  const seoSettings = seoLinkSettingsSchema.parse(
    seoTable?.integration_settings,
  );
  const savedGaId = seoSettings.linkedGaTableId;
  const savedGscId = seoSettings.linkedGscTableId;
  // Keep this client's tables (any accessible tenant) plus the explicitly
  // saved link. Do not offer every Analytics property in the tenant —
  // a link to another client's table 403s for campaigners.
  const gaTables = all
    .filter(
      (t) =>
        t.integration_type === "google_analytics" &&
        forThisClient(t, savedGaId),
    )
    .map(withSeoTableSettings);
  const gscTables = all
    .filter(
      (t) =>
        t.integration_type === "google_search_console" &&
        forThisClient(t, savedGscId),
    )
    .map(withSeoTableSettings);
  return { gaTables, gscTables };

  /** Read the legacy client pin from stored table settings. */
  function settingsClientId(table: { integration_settings?: unknown }) {
    return seoLinkSettingsSchema.parse(table.integration_settings).clientId;
  }

  /** Keep this client's table or the table explicitly saved for it. */
  function forThisClient(
    table: {
      id: string;
      client_id?: string | null;
      integration_settings?: unknown;
    },
    savedId: string | null,
  ) {
    return (
      table.client_id === clientId ||
      settingsClientId(table) === clientId ||
      (!!savedId && table.id === savedId)
    );
  }
}

export type SeoCrmTableRow = Pick<
  Tables<"crm_tables">,
  | "id"
  | "tenant_id"
  | "name"
  | "slug"
  | "integration_type"
  | "integration_settings"
  | "client_id"
  | "agency_id"
>;

export type SeoCrmTable = ReturnType<
  typeof withSeoTableSettings<SeoCrmTableRow>
>;

const seoLinkSettingsSchema = z
  .object({
    clientId: z.unknown(),
    client_id: z.unknown(),
    linkedGaTableId: z.string().nullable().catch(null),
    linkedGscTableId: z.string().nullable().catch(null),
  })
  .transform((settings) => {
    // An invalid non-null legacy pin must not fall through to the second alias.
    const clientId = settings.clientId ?? settings.client_id;
    return {
      clientId: typeof clientId === "string" ? clientId : null,
      linkedGaTableId: settings.linkedGaTableId,
      linkedGscTableId: settings.linkedGscTableId,
    };
  })
  .catch({ clientId: null, linkedGaTableId: null, linkedGscTableId: null });
