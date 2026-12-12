import { supabase } from "@/integrations/supabase/client";
import { parseImportDate } from "./importDate";
import type { ParsedRow } from "./parseCsvRows";
import type { TrackingConfig } from "./queries";

/** What an import did: sessions written and the errors met. */
export interface ImportResult {
  success: boolean;
  imported: number;
  errors: Array<string>;
}

type ImportInput = {
  tenantId: string | null;
  parsedData: Array<ParsedRow>;
  trackingConfigs: Array<TrackingConfig>;
  selectedClientId: string;
};

/** The client's tracking config id, creating one when the client has none. */
async function trackingConfigIdFor(
  tenantId: string,
  trackingConfigs: Array<TrackingConfig>,
  selectedClientId: string,
) {
  let trackingConfigId = trackingConfigs.find(
    (tc: TrackingConfig) => tc.client_id === selectedClientId,
  )?.id;

  if (!trackingConfigId && selectedClientId) {
    const { data: newConfig, error } = await supabase
      .from("site_tracking_configs")
      .insert({
        tenant_id: tenantId,
        client_id: selectedClientId,
        website_domain: "imported.data",
      })
      .select("id")
      .single();

    if (error) {
      throw error;
    }
    trackingConfigId = newConfig.id;
  }

  if (!trackingConfigId) {
    throw new Error("No tracking configuration found");
  }
  return trackingConfigId;
}

type Tally = { imported: number; errors: Array<string> };

/** Writes one day's synthetic sessions, counting each into the tally. */
async function importDay(
  row: ParsedRow,
  parsedDate: Date,
  tenantId: string,
  trackingConfigId: string,
  tally: Tally,
) {
  const sessionsToCreate = row.sessions || 1;
  const avgDuration = row.avgDuration || 120;
  const avgPages = row.pageviews
    ? Math.ceil(row.pageviews / sessionsToCreate)
    : 2;
  const bounceCount = row.bounceRate
    ? Math.round(sessionsToCreate * (row.bounceRate / 100))
    : 0;

  for (let i = 0; i < sessionsToCreate; i++) {
    const sessionTime = new Date(parsedDate);
    sessionTime.setHours(
      Math.floor(Math.random() * 24),
      Math.floor(Math.random() * 60),
    );

    const isBounce = i < bounceCount;

    const { error: sessionError } = await supabase
      .from("site_sessions")
      .insert({
        tenant_id: tenantId,
        tracking_config_id: trackingConfigId,
        visitor_id: `imported_${row.date}_${i}`,
        started_at: sessionTime.toISOString(),
        duration_seconds: isBounce
          ? Math.floor(Math.random() * 10)
          : avgDuration + Math.floor(Math.random() * 60 - 30),
        page_count: isBounce ? 1 : avgPages,
        is_bounce: isBounce,
        utm_source: "imported",
        device_type: "desktop",
        browser: "imported",
      });

    if (sessionError) {
      tally.errors.push(
        `Session error for ${row.date}: ${sessionError.message}`,
      );
    } else {
      tally.imported++;
    }
  }
}

/** Imports each parsed day as synthetic sessions of the client's site. */
export async function importParsedRows({
  tenantId,
  parsedData,
  trackingConfigs,
  selectedClientId,
}: ImportInput): Promise<ImportResult> {
  if (!tenantId || parsedData.length === 0) {
    throw new Error("Missing data");
  }
  const trackingConfigId = await trackingConfigIdFor(
    tenantId,
    trackingConfigs,
    selectedClientId,
  );

  const tally: Tally = { imported: 0, errors: [] };

  for (const row of parsedData) {
    try {
      const parsedDate = parseImportDate(row.date);
      if (!parsedDate) {
        tally.errors.push(`Invalid date format: ${row.date}`);
        continue;
      }
      await importDay(row, parsedDate, tenantId, trackingConfigId, tally);
    } catch (err) {
      tally.errors.push(
        `Error processing ${row.date}: ${(err as Error).message}`,
      );
    }
  }

  const { imported, errors } = tally;
  return { success: errors.length === 0, imported, errors };
}
