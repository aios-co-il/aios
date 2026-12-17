import { z } from "zod";
import {
  Constants,
  type Enums,
  type Json,
} from "@/integrations/supabase/types";
import { isJsonObject, type JsonColumnObject } from "@/lib/jsonFields";

export type MarketingApprovalMode = Enums<"marketing_approval_mode">;

const approvalModeSchema = z.enum(
  Constants.public.Enums.marketing_approval_mode,
);

export function isApprovalMode(value: unknown): value is MarketingApprovalMode {
  return approvalModeSchema.safeParse(value).success;
}

export type SeoTableSettings = JsonColumnObject & {
  campaign_type?: string | null;
  default_report_mode?: string | null;
};

function stringOrNull(value: Json | undefined) {
  return typeof value === "string" || value === null ? value : undefined;
}

/** GA/GSC table settings with the report-mode fields narrowed to strings. */
export function withSeoTableSettings<
  T extends { integration_settings: Json | null },
>(
  table: T,
): Omit<T, "integration_settings"> & {
  integration_settings: SeoTableSettings | null;
} {
  const raw = table.integration_settings;
  if (!isJsonObject(raw)) {
    return { ...table, integration_settings: null };
  }
  const { campaign_type, default_report_mode, ...rest } = raw;
  const settings: SeoTableSettings = { ...rest };
  const campaignType = stringOrNull(campaign_type);
  if (campaignType !== undefined) {
    settings.campaign_type = campaignType;
  }
  const reportMode = stringOrNull(default_report_mode);
  if (reportMode !== undefined) {
    settings.default_report_mode = reportMode;
  }
  return { ...table, integration_settings: settings };
}
