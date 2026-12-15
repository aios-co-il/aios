import { toPublicTableSettings } from "../../_shared/share-links/public-table-settings.ts";
import type { ShareDb } from "../http.ts";
import {
  shareTableAdAccountLinks,
  supabaseShareAdAccountReads,
} from "../share-ad-account-links.ts";
import type { ShareTable, StoredRow } from "../share.ts";
import type { SeoClientContext } from "./client-context.ts";
import type { GscBundle } from "./gsc-bundle.ts";
import type { LinkedTable } from "./linked-tables.ts";
import type { MaskyooResult } from "./maskyoo.ts";
import type { SeoMonthly } from "./monthly.ts";

/** The parts of the full SEO share payload. */
export type SeoPayloadParts = {
  agencyName: string | null;
  fields: Array<StoredRow> | null;
  targetClientId: string | null;
  context: SeoClientContext;
  ahrefsReports: Array<StoredRow>;
  gaTable: LinkedTable;
  gaRecords: Array<StoredRow>;
  gscTable: LinkedTable;
  gscBundle: GscBundle;
  maskyooResult: MaskyooResult;
  seoMonthly: SeoMonthly;
};

/** The full SEO share payload, with each table's settings filtered for the public. */
export async function buildSeoPayload(
  supabase: ShareDb,
  table: ShareTable,
  parts: SeoPayloadParts,
) {
  const adAccountLinks = await shareTableAdAccountLinks(
    table,
    supabaseShareAdAccountReads(supabase),
  );
  const { context, gscBundle } = parts;

  return {
    table: {
      id: table.id,
      name: table.name,
      integration_type: table.integration_type,
      // The report's goal reads the "איקומרס" category too (AIO-494).
      category: table.category ?? null,
      integration_settings: toPublicTableSettings(table.integration_settings),
      agency_name: parts.agencyName,
      client_id: parts.targetClientId || null,
    },
    fields: parts.fields || [],
    records: [],
    ahrefs_reports: parts.ahrefsReports || [],
    ga_table: toPublicLinkedTable(parts.gaTable),
    ga_records: parts.gaRecords,
    gsc_table: toPublicLinkedTable(parts.gscTable),
    gsc_records: gscBundle.gscRecords,
    gsc_multi_period: gscBundle.gscMultiPeriod,
    gsc_synced_at: gscBundle.gscSyncedAt,
    maskyoo_snapshots: parts.maskyooResult.snapshots,
    maskyoo_period: parts.maskyooResult.period,
    seo_monthly: parts.seoMonthly,
    seo_keyword_relevance: {
      force_relevant: context.seoForceRelevant,
      force_irrelevant: context.seoForceIrrelevant,
    },
    ad_account_links: adAccountLinks,
    has_email_restriction: false,
  };
}

/** A linked GA or GSC table as the public payload shows it. */
function toPublicLinkedTable(linkedTable: LinkedTable) {
  return linkedTable
    ? {
        id: linkedTable.id,
        name: linkedTable.name,
        integration_settings: toPublicTableSettings(
          linkedTable.integration_settings,
        ),
      }
    : null;
}
