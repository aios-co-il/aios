import type { MutableRefObject } from "react";
import { supabase } from "@/integrations/supabase/client";
import { dateMinus } from "./gscDateRange";
import type { GscKeywordData, GscMultiPeriodData } from "./gscTypes";

/**
 * Each period is a 28-day window ending at the given offset, except
 * `current`: 90 days with full pagination (aggregateAll), so the SEO
 * dashboard can merge GSC traffic into all Ahrefs keywords.
 */
const PERIODS = {
  current: { startOffset: 90, endOffset: 0, aggregateAll: true },
  prevMonth: { startOffset: 58, endOffset: 30, aggregateAll: false },
  threeMonth: { startOffset: 118, endOffset: 90, aggregateAll: false },
  yearly: { startOffset: 393, endOffset: 365, aggregateAll: false },
} as const;

type PeriodKey = keyof typeof PERIODS;

/** Inputs for the four parallel fetch-gsc-data calls. */
export interface FetchGscPeriodsInput {
  clientId: string;
  integrationId: string;
  siteUrl: string;
  forceLiveRef: MutableRefObject<boolean>;
  onMultiPeriodLoaded?: (data: GscMultiPeriodData) => void;
  /** Called when any call says the connection's token was revoked. */
  onNeedsReconnect: () => void;
}

/** Fetches the current, previous-month, 3-month and yearly query rows. */
export async function fetchGscPeriods({
  clientId,
  integrationId,
  siteUrl,
  forceLiveRef,
  onMultiPeriodLoaded,
  onNeedsReconnect,
}: FetchGscPeriodsInput): Promise<GscMultiPeriodData> {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session) {
    throw new Error("Not authenticated");
  }
  const entries = Object.entries(PERIODS) as Array<
    [PeriodKey, (typeof PERIODS)[PeriodKey]]
  >;
  const responses = await Promise.all(
    entries.map(([, p]) =>
      supabase.functions.invoke("fetch-gsc-data", {
        body: {
          clientId,
          integrationId,
          siteUrl,
          startDate: dateMinus(p.startOffset),
          endDate: dateMinus(p.endOffset),
          aggregateAll: p.aggregateAll,
          forceLive: forceLiveRef.current,
        },
        headers: { Authorization: `Bearer ${session.access_token}` },
      }),
    ),
  );
  forceLiveRef.current = false;
  const result: GscMultiPeriodData = {
    current: [],
    prevMonth: [],
    threeMonth: [],
    yearly: [],
  };
  entries.forEach(([key], idx) => {
    const rows = Array.isArray(responses[idx].data?.rows)
      ? responses[idx].data.rows
      : [];
    result[key] = rows as Array<GscKeywordData>;
  });
  if (responses.some((r) => r?.data?.needs_reconnect)) {
    onNeedsReconnect();
  }
  onMultiPeriodLoaded?.(result);
  return result;
}
