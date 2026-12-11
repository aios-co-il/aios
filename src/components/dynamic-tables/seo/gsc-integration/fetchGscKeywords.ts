import type { MutableRefObject } from "react";
import { supabase } from "@/integrations/supabase/client";
import { computeRange } from "./gscDateRange";
import type { GscDateRange, GscKeywordData } from "./gscTypes";

/** Inputs for one fetch-gsc-data call over the selected date range. */
export interface FetchGscKeywordsInput {
  clientId: string;
  integrationId: string;
  siteUrl: string;
  keywords?: Array<string>;
  dateRange: GscDateRange;
  /** Asks the server to skip its cache once; reset after the call starts. */
  forceLiveRef: MutableRefObject<boolean>;
  /** Silent enrichment: a failed call yields no rows instead of an error. */
  hideTable: boolean;
  onDataLoaded?: (data: Array<GscKeywordData>) => void;
  /** Called when the server says the connection's token was revoked. */
  onNeedsReconnect: () => void;
}

/** Fetches the query rows of the selected property and date range. */
export async function fetchGscKeywords({
  clientId,
  integrationId,
  siteUrl,
  keywords,
  dateRange,
  forceLiveRef,
  hideTable,
  onDataLoaded,
  onNeedsReconnect,
}: FetchGscKeywordsInput): Promise<Array<GscKeywordData>> {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session) {
    throw new Error("Not authenticated");
  }
  const { startDate, endDate } = computeRange(dateRange);
  const response = await supabase.functions.invoke("fetch-gsc-data", {
    body: {
      clientId,
      integrationId,
      siteUrl,
      keywords: keywords || [],
      startDate,
      endDate,
      forceLive: forceLiveRef.current,
    },
    headers: { Authorization: `Bearer ${session.access_token}` },
  });
  forceLiveRef.current = false;
  if (response.error) {
    if (hideTable) {
      console.warn("[GSC] silent enrich fetch failed:", response.error);
      onDataLoaded?.([]);
      return [];
    }
    throw response.error;
  }
  if (response.data?.needs_reconnect) {
    onNeedsReconnect();
  }
  const rows = Array.isArray(response.data?.rows) ? response.data.rows : [];
  onDataLoaded?.(rows);
  return rows as Array<GscKeywordData>;
}
