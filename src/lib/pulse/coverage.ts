import { pulsePlatformOf } from "@functions/_shared/pulse/platforms.ts";
import type { PulseCampaignTable, PulseSnapshotRow } from "./types";

export function clientHasCampaignService(
  services: Array<string> | null | undefined,
): boolean {
  if (!Array.isArray(services)) {
    return false;
  }
  return services.includes("ppc_meta") || services.includes("ppc_google");
}

export function clientHasConnectedCampaignTables(
  tables: Array<PulseCampaignTable> | null | undefined,
): boolean {
  if (!Array.isArray(tables) || !tables.length) {
    return false;
  }
  return tables.some(
    (table) => pulsePlatformOf(table.integration_type) !== null,
  );
}

export function clientHasCampaignCoverage(
  services: Array<string> | null | undefined,
  tables: Array<PulseCampaignTable> | null | undefined,
): boolean {
  return (
    clientHasCampaignService(services) ||
    clientHasConnectedCampaignTables(tables)
  );
}

/** Clients with campaign tables but no stored campaign_breakdown on snapshot. */
export function pulseClientsNeedingRecordBuild(input: {
  snapshots: Array<PulseSnapshotRow>;
  tables: Array<PulseCampaignTable>;
}): Array<string> {
  const clientsWithTables = new Set(
    input.tables.map((table) => table.client_id),
  );
  const snapshotByClient = new Map(
    input.snapshots.map((row) => [row.client_id, row]),
  );
  const needsBuild: Array<string> = [];
  for (const clientId of clientsWithTables) {
    const snapshot = snapshotByClient.get(clientId);
    if (!snapshot || !Array.isArray(snapshot.campaign_breakdown)) {
      needsBuild.push(clientId);
    }
  }
  return needsBuild;
}

export function pulseFallbackTableIds(
  tables: Array<PulseCampaignTable>,
  clientIds: Array<string>,
): Array<string> {
  const pending = new Set(clientIds);
  return tables
    .filter((table) => pending.has(table.client_id))
    .map((table) => table.id);
}

/** Skip facebook_insights when the same client also has facebook_ecommerce (avoid double cards). */
export function filterDuplicateFacebookPulseTables<
  T extends { id: string; client_id: string; integration_type: string },
>(tables: Array<T>): Array<T> {
  const clientFbTypes = new Map<string, Set<string>>();
  for (const table of tables) {
    if (
      table.integration_type !== "facebook_insights" &&
      table.integration_type !== "facebook_ecommerce"
    ) {
      continue;
    }
    const types = clientFbTypes.get(table.client_id) ?? new Set<string>();
    types.add(table.integration_type);
    clientFbTypes.set(table.client_id, types);
  }
  const skipTableIds = new Set<string>();
  for (const table of tables) {
    if (table.integration_type === "facebook_insights") {
      const types = clientFbTypes.get(table.client_id);
      if (types?.has("facebook_ecommerce")) {
        skipTableIds.add(table.id);
      }
    }
  }
  return tables.filter((table) => !skipTableIds.has(table.id));
}
