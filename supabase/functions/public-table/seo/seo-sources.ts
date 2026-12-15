import type { ShareDb } from "../http.ts";
import type { StoredRow } from "../share.ts";
import { fetchPublicAhrefsReports } from "./ahrefs-fetch.ts";
import {
  type SeoClientContext,
  loadSeoClientContext,
} from "./client-context.ts";
import { type LinkedTable, loadLinkedTables } from "./linked-tables.ts";
import { type MaskyooResult, loadMaskyooSnapshots } from "./maskyoo.ts";
import {
  EMPTY_SEO_MONTHLY,
  type SeoMonthly,
  loadSeoMonthly,
} from "./monthly.ts";
import type { SeoSettings } from "./settings.ts";

/** Everything the SEO report reads before its GA and GSC keywords. */
export type SeoSources = {
  context: SeoClientContext;
  tenants: Array<string>;
  ahrefsReports: Array<StoredRow>;
  gaTable: LinkedTable;
  gscTable: LinkedTable;
  maskyooResult: MaskyooResult;
  seoMonthly: SeoMonthly;
};

/**
 * Reads the client context, then the Ahrefs reports, linked GA and GSC
 * tables, call snapshots and monthly work in parallel. A GSC-only request
 * skips all but the linked tables.
 */
export async function loadSeoSources(
  supabase: ShareDb,
  tableTenantId: string,
  settings: SeoSettings,
  seoPart: string | null,
): Promise<SeoSources> {
  const { targetClientId, targetDomain } = settings;
  const gscOnly = seoPart === "gsc";

  const contextPromise = loadSeoClientContext(
    supabase,
    tableTenantId,
    targetClientId,
  );
  const tenantsPromise = contextPromise.then((context) =>
    Array.from(context.accessibleTenantIds),
  );

  const [ahrefsReports, { gaTable, gscTable }, maskyooResult, seoMonthly] =
    await Promise.all([
      gscOnly
        ? Promise.resolve([] as Array<StoredRow>)
        : tenantsPromise.then((tenants) =>
            fetchPublicAhrefsReports(
              supabase,
              tenants,
              targetClientId,
              targetDomain,
            ),
          ),
      tenantsPromise.then((tenants) =>
        loadLinkedTables(
          supabase,
          tenants,
          targetClientId,
          settings.linkedGaTableId,
          settings.linkedGscTableId,
        ),
      ),
      gscOnly
        ? Promise.resolve({ snapshots: [], period: null })
        : tenantsPromise.then((tenants) =>
            loadMaskyooSnapshots(supabase, tenants, targetClientId),
          ),
      gscOnly
        ? Promise.resolve(EMPTY_SEO_MONTHLY)
        : contextPromise.then((context) =>
            loadSeoMonthly(
              supabase,
              targetClientId,
              context.clientName,
              targetDomain || context.clientWebsite,
            ),
          ),
    ]);

  const context = await contextPromise;
  return {
    context,
    tenants: Array.from(context.accessibleTenantIds),
    ahrefsReports,
    gaTable,
    gscTable,
    maskyooResult,
    seoMonthly,
  };
}
