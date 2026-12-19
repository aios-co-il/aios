import type { Json } from "@/integrations/supabase/types";
import { isRecord } from "../../../supabase/functions/_shared/is-record";
import { z } from "zod";

/** GA/GSC table settings with the report-mode fields narrowed to strings. */
export function withSeoTableSettings<
  T extends { integration_settings: Json | null },
>(
  table: T,
): Omit<T, "integration_settings"> & {
  integration_settings: SeoTableSettings | null;
} {
  const raw = table.integration_settings;
  if (!isRecord(raw)) {
    return { ...table, integration_settings: null };
  }
  const { campaign_type, default_report_mode, ...rest } = raw;
  const narrowed = seoTableSettingsSchema.parse({
    campaign_type,
    default_report_mode,
  });
  const settings: SeoTableSettings = { ...rest };
  const campaignType = narrowed.campaign_type;
  if (campaignType !== undefined) {
    settings.campaign_type = campaignType;
  }
  const reportMode = narrowed.default_report_mode;
  if (reportMode !== undefined) {
    settings.default_report_mode = reportMode;
  }
  return { ...table, integration_settings: settings };
}

const seoTableSettingsSchema = z.object({
  campaign_type: z.string().nullable().optional().catch(undefined),
  default_report_mode: z.string().nullable().optional().catch(undefined),
});

export type SeoTableSettings = z.infer<typeof seoTableSettingsSchema>;
