/**
 * The pulse dashboard's "not connected" list: which clients the pulse cannot
 * read, and why, in words a campaigner acts on. These findings left the
 * instant WhatsApp (critical only), so the dashboard is where they are seen.
 */

/** Why a client's campaigns cannot be read. */
export type UnconnectedKind =
  "table_off" | "analytics_only" | "no_table" | "stale_sync";

/** How each kind reads on the dashboard and in the campaigner's task. */
export const UNCONNECTED_KIND_LABELS: Record<UnconnectedKind, string> = {
  table_off: "טבלת הקמפיינים כבויה",
  analytics_only: "רק Analytics / SEO מחובר, אין טבלת קמפיינים",
  no_table: "אין טבלת קמפיינים",
  stale_sync: "סנכרון ישן",
};

/** The report tables whose data the pulse reads as campaigns. */
const CAMPAIGN_TABLE_TYPES = new Set([
  "facebook_insights",
  "facebook_ecommerce",
  "google_ads",
]);

/** Tables that hold site or search data only. */
const ANALYTICS_TABLE_TYPES = new Set([
  "google_analytics",
  "google_search_console",
  "ahrefs",
]);

/** The snapshot fields the list reads. */
export type UnconnectedSnapshot = {
  client_id: string;
  flags?: Array<string> | null;
};

/** A client's report table, as crm_tables holds it. */
export type ClientReportTable = {
  client_id: string | null;
  integration_type: string | null;
  campaign_active: boolean | null;
};

/** One client the pulse cannot read. */
export type UnconnectedClient = {
  clientId: string;
  kind: UnconnectedKind;
  /** The snapshot flag behind it, for the detail line. */
  flag: string | null;
};

/**
 * The clients whose snapshot says no campaign table or a stale sync, each
 * with its kind: a stale sync on a connected table, all campaign tables
 * switched off, only Analytics/SEO tables, or no table at all. Acknowledged
 * pairs (client + kind) are left out, so a new kind shows again.
 */
export function unconnectedClients(
  snapshots: Array<UnconnectedSnapshot>,
  tables: Array<ClientReportTable>,
  acknowledged: Set<string>,
): Array<UnconnectedClient> {
  const result: Array<UnconnectedClient> = [];
  const seen = new Set<string>();
  for (const snapshot of snapshots) {
    if (seen.has(snapshot.client_id)) {
      continue;
    }
    seen.add(snapshot.client_id);

    const finding = unconnectedFinding(snapshot, tables);
    if (
      finding &&
      !acknowledged.has(acknowledgementKey(snapshot.client_id, finding.kind))
    ) {
      result.push({ clientId: snapshot.client_id, ...finding });
    }
  }
  return result;
}

/** The key of an acknowledgement: one per client and kind. */
export function acknowledgementKey(clientId: string, kind: string): string {
  return `${clientId}:${kind}`;
}

/** The client's kind and flag, or null when the pulse reads it. */
function unconnectedFinding(
  snapshot: UnconnectedSnapshot,
  tables: Array<ClientReportTable>,
): { kind: UnconnectedKind; flag: string } | null {
  const flags = Array.isArray(snapshot.flags) ? snapshot.flags : [];
  const noTable = flags.find((flag) => flag.includes("אין טבלת"));
  const stale = flags.find((flag) => flag.includes("סנכרון ישן"));
  if (!noTable) {
    return stale ? { kind: "stale_sync", flag: stale } : null;
  }

  const own = tables.filter((table) => table.client_id === snapshot.client_id);
  const campaignTables = own.filter((table) =>
    CAMPAIGN_TABLE_TYPES.has(table.integration_type ?? ""),
  );
  if (campaignTables.some((table) => table.campaign_active === false)) {
    return { kind: "table_off", flag: noTable };
  }
  if (
    !campaignTables.length &&
    own.some((table) => ANALYTICS_TABLE_TYPES.has(table.integration_type ?? ""))
  ) {
    return { kind: "analytics_only", flag: noTable };
  }
  return { kind: "no_table", flag: noTable };
}
