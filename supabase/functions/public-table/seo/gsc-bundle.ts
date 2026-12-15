import {
  type GscKeywordRow,
  gscBundleToMultiPeriod,
  mapGscRowsToCrmRecords,
  readGscSnapshots,
} from "../../_shared/gscKeywords.ts";
import type { ShareDb } from "../http.ts";
import type { StoredRow } from "../share.ts";
import { fetchLiveGsc } from "./gsc-live.ts";

/** Keyword rows per comparison period. */
export type GscMultiPeriod = {
  prevMonth: Array<GscKeywordRow>;
  threeMonth: Array<GscKeywordRow>;
  yearly: Array<GscKeywordRow>;
};

/** The GSC keywords the SEO share shows, and when they were read. */
export type GscBundle = {
  gscRecords: Array<StoredRow>;
  gscMultiPeriod: GscMultiPeriod | null;
  gscSyncedAt: string | null;
};

/** What the GSC read needs to know about the share. */
export type GscBundleInput = {
  siteUrl: string | null;
  tenants: Array<string>;
  targetClientId: string | null;
  gscTableId: string | null;
  liveGsc: boolean;
};

/**
 * The site's GSC keywords: the stored snapshots, else the GSC table's
 * records, and the live API when asked or when nothing is stored. Each
 * source's failure is logged and the next one is tried.
 */
export async function loadGscBundle(
  supabase: ShareDb,
  input: GscBundleInput,
): Promise<GscBundle> {
  const bundle: GscBundle = {
    gscRecords: [],
    gscMultiPeriod: null,
    gscSyncedAt: null,
  };
  if (!input.siteUrl) {
    return bundle;
  }

  try {
    const snapshotBundle = await readGscSnapshots(
      supabase,
      input.tenants,
      input.siteUrl,
      input.targetClientId,
    );
    if (snapshotBundle) {
      bundle.gscSyncedAt = snapshotBundle.synced_at;
      if (snapshotBundle.current_90d.length > 0) {
        bundle.gscRecords = mapGscRowsToCrmRecords(snapshotBundle.current_90d);
      }
      bundle.gscMultiPeriod = gscBundleToMultiPeriod(snapshotBundle);
    }
  } catch (e) {
    console.error("Error reading GSC snapshots:", e);
  }

  if (bundle.gscRecords.length === 0 && input.gscTableId) {
    await appendGscTableRecords(supabase, input.gscTableId, bundle.gscRecords);
  }

  if (input.liveGsc || bundle.gscRecords.length === 0) {
    await fetchLiveGsc(supabase, input.tenants, input.siteUrl, bundle);
  }

  return bundle;
}

/** Appends up to 3,000 of the GSC table's newest records, a page at a time. */
async function appendGscTableRecords(
  supabase: ShareDb,
  gscTableId: string,
  gscRecords: Array<StoredRow>,
) {
  try {
    for (let from = 0; from < 3000; from += 1000) {
      const { data: page, error } = await supabase
        .from("crm_records")
        .select("id, data")
        .eq("table_id", gscTableId)
        .order("created_at", { ascending: false })
        .range(from, from + 999);
      if (error || !page || page.length === 0) {
        break;
      }
      gscRecords.push(...page);
      if (page.length < 1000) {
        break;
      }
    }
  } catch (e) {
    console.error("Error fetching GSC records:", e);
  }
}
