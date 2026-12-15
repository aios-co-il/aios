import {
  clientNoResultsHeld,
  clientNoResultsHeldFlag,
  type ClientNoResultsWindow,
} from "./no-results-window.ts";
import {
  CAMPAIGN_SERVICES,
  type CampaignTableLike,
  type PulseStatus,
  isSyncStale,
  pickFreshestTablePerPlatform,
  platformLabel,
} from "./sync-tables.ts";

/** Ecommerce metrics when client flag is set OR an active facebook_ecommerce table exists. */
export function effectiveIsEcommerce(
  clientIsEcommerce: boolean | null | undefined,
  tables: Array<CampaignTableLike>,
): boolean {
  if (clientIsEcommerce) {
    return true;
  }
  return tables.some(
    (table) =>
      table.integration_type === "facebook_ecommerce" &&
      table.campaign_active !== false,
  );
}

/** The client's campaign services (Meta / Google PPC) from its services list. */
export function clientCampaignServices(services: unknown): Set<string> {
  return new Set(
    (Array.isArray(services) ? services : [])
      .map((service) => String(service))
      .filter((service) => CAMPAIGN_SERVICES.has(service)),
  );
}

/** True when the table's platform is one of the client's campaign services. */
export function tableMatchesServices(
  table: CampaignTableLike,
  services: Set<string>,
): boolean {
  if (table.integration_type === "google_ads") {
    return services.has("ppc_google");
  }
  if (
    table.integration_type === "facebook_insights" ||
    table.integration_type === "facebook_ecommerce"
  ) {
    return services.has("ppc_meta");
  }
  return false;
}

export type ClassifyPulseInput = {
  /** Active (campaign_active !== false) tables matched to the client's services. */
  activeTables: Array<CampaignTableLike>;
  /** True when at least one campaign-report table exists for an expected service (even if all paused). */
  hasConfiguredCampaignTable: boolean;
  recentRecordCount: number;
  isEcommerce: boolean;
  spend7: number;
  leads7: number;
  purchases7: number;
  roas: number | null;
  cplChangePct: number | null;
  /** Open `campaign_stopped` alerts attributed to this client's active tables. */
  stoppedCampaignCount?: number;
  nowMs?: number;
  /** The client's no-results days and the goal's results in them (AIO-502); missing means 7. */
  noResultsWindow?: ClientNoResultsWindow;
};

/** Adds a stopped-campaign flag and raises the status when campaigns stopped. */
function applyStoppedCampaigns(
  status: PulseStatus,
  flags: Array<string>,
  stoppedCampaignCount: number | undefined,
): { status: PulseStatus; flags: Array<string> } {
  const count = stoppedCampaignCount ?? 0;
  if (count <= 0) {
    return { status, flags };
  }
  flags.push(count === 1 ? "קמפיין נעצר" : `${count} קמפיינים נעצרו`);
  return { status: "critical", flags };
}

/**
 * Classify a client row for the deterministic campaign pulse.
 *
 * - no_data: no campaign report table connected for expected services
 * - warning: tables connected but sync/data stale, or soft metric issues
 * - critical / healthy: metric-driven when recent data exists
 *
 * A missing client call never changes the status (AIO-227): it is reported as
 * the separate `no_recent_client_call` indicator (see pulse/client-call.ts).
 */
export function classifyCampaignPulseStatus(input: ClassifyPulseInput): {
  status: PulseStatus;
  flags: Array<string>;
  stalePlatforms: Array<string>;
} {
  const flags: Array<string> = [];
  const nowMs = input.nowMs ?? Date.now();
  // Stale = freshest table per platform is stale (ignore abandoned duplicates).
  const stalePlatforms = pickFreshestTablePerPlatform(input.activeTables)
    .filter((table) => isSyncStale(table, nowMs))
    .map((table) => platformLabel(table.integration_type));

  if (!input.hasConfiguredCampaignTable || input.activeTables.length === 0) {
    return {
      status: "no_data",
      flags: ["אין טבלת קמפיין מחוברת"],
      stalePlatforms,
    };
  }

  if (input.recentRecordCount === 0) {
    const staleNote = stalePlatforms.length
      ? ` (${stalePlatforms.join(", ")})`
      : "";
    const stopped = applyStoppedCampaigns(
      "warning",
      [`סנכרון ישן או חסר — אין נתונים ב-30 הימים האחרונים${staleNote}`],
      input.stoppedCampaignCount,
    );
    return { ...stopped, stalePlatforms };
  }

  let status: PulseStatus = "healthy";
  const held = clientNoResultsHeld(input.noResultsWindow);
  const heldDays = input.noResultsWindow?.days ?? 0;
  if (input.isEcommerce) {
    if (input.spend7 > 0 && input.purchases7 === 0 && held) {
      status = "warning";
      flags.push(clientNoResultsHeldFlag("רכישות", heldDays));
    } else if (input.spend7 > 0 && input.purchases7 === 0) {
      status = "critical";
      flags.push("הוצאה ללא רכישות");
    } else if (input.roas !== null && input.roas < 1) {
      status = "critical";
      flags.push("החזר על ההוצאה (ROAS) נמוך מ-1");
    } else if (input.roas !== null && input.roas < 1.5) {
      status = "warning";
      flags.push("החזר על ההוצאה (ROAS) נמוך");
    }
  } else if (input.spend7 > 0 && input.leads7 === 0 && held) {
    status = "warning";
    flags.push(clientNoResultsHeldFlag("לידים", heldDays));
  } else if (input.spend7 > 0 && input.leads7 === 0) {
    status = "critical";
    flags.push("הוצאה ללא לידים");
  } else if (input.cplChangePct !== null && input.cplChangePct > 25) {
    status = "warning";
    flags.push(`עלות לליד עלתה ב-${Math.round(input.cplChangePct * 10) / 10}%`);
  }

  if (stalePlatforms.length) {
    flags.push(`סנכרון ישן או חסר: ${stalePlatforms.join(", ")}`);
    if (status === "healthy") {
      status = "warning";
    }
  }

  const stopped = applyStoppedCampaigns(
    status,
    flags,
    input.stoppedCampaignCount,
  );
  return { ...stopped, stalePlatforms };
}
