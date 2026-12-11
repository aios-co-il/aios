import { isRecord } from "../../_shared/ads-sync/is-record.ts";
import type { DbClient } from "../../_shared/supabase-clients.ts";
import type { GaTable } from "../table.ts";
import { candidateToken, probePropertyAccess } from "./candidate-token.ts";
import { candidateConnections } from "./candidates.ts";
import {
  type GaIntegration,
  settingsCopy,
  type StoredConnection,
} from "./stored-connection.ts";

/**
 * The token the reports run with: the first connection that can read the
 * property. When that is not the stored one, the table is repointed to it.
 * A non-permission error (quota and the like) on the stored connection keeps
 * it, so the reports surface that error.
 */
export async function resolvePropertyAccess(
  supabase: DbClient,
  table: GaTable,
  connection: StoredConnection,
): Promise<string> {
  const candidates = await candidateConnections(
    supabase,
    table,
    connection.integration,
  );
  let lastErr = "";
  for (const cand of candidates) {
    const candSettings = settingsCopy(cand);
    if (candSettings.needs_reauth) {
      continue;
    }
    try {
      const token = await candidateToken(supabase, cand, candSettings, false);
      const probe = await probePropertyAccess(table.propertyId, token);
      if (!probe.ok) {
        lastErr = probe.message || "permission denied";
        const isPermission = /permission|Permission|403|PERMISSION/i.test(
          lastErr,
        );
        if (!isPermission && cand.id === connection.integration.id) {
          // Fall through to normal sync with preferred; it will surface the error
          return token;
        }
        continue;
      }
      if (cand.id !== table.integrationId) {
        await repointTable(supabase, table, cand, candSettings);
      }
      return token;
    } catch (e: unknown) {
      lastErr = String((isRecord(e) && e.message) || e);
      continue;
    }
  }
  throw new Error(
    lastErr ||
      "No Google Analytics connection in the org can access this property",
  );
}

/** Points the table at the connection that can read its property. */
async function repointTable(
  supabase: DbClient,
  table: GaTable,
  cand: GaIntegration,
  candSettings: { google_email?: unknown },
): Promise<void> {
  await supabase
    .from("crm_tables")
    .update({
      integration_settings: {
        ...(table.settings || {}),
        integrationId: cand.id,
      },
      updated_at: new Date().toISOString(),
    })
    .eq("id", table.id);
  console.log(
    `[sync-ga] repointed table ${table.id} → integration ${cand.id} (${candSettings.google_email || "unknown"})`,
  );
}
