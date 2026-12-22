import { z } from "zod";
import { isRecord } from "../../../supabase/functions/_shared/is-record";
import type { Tables } from "@/integrations/supabase/types";

/** Keep the first named campaign per ID and the selector's existing label ordering. */
export function campaignChoices(
  records: Array<Pick<Tables<"crm_records">, "data">>,
) {
  const choices = new Map<string, string>();
  for (const record of records) {
    const { campaign_id, campaign_name } = campaignChoiceSchema.parse(
      record.data,
    );
    if (campaign_id && campaign_name && !choices.has(campaign_id)) {
      choices.set(campaign_id, campaign_name);
    }
  }
  return Array.from(choices.entries())
    .map(([campaign_id, campaign_name]) => ({ campaign_id, campaign_name }))
    .sort((a, b) => a.campaign_name.localeCompare(b.campaign_name));
}

/** Invalid mapping containers keep the previous snapshot; valid maps retain text entries. */
export function readSavedCampaignMappings(value: unknown) {
  return savedCampaignMappingsSchema.parse(value);
}

const campaignText = z
  .union([
    z.string(),
    z
      .number()
      .finite()
      .transform((value) => String(value)),
  ])
  .optional()
  .catch(undefined);

const campaignChoiceSchema = z
  .object({
    campaign_id: campaignText,
    campaign_name: campaignText,
  })
  .catch({});

const campaignMap = z
  .unknown()
  .refine(isRecord)
  .transform((entries) =>
    Object.fromEntries(
      Object.entries(entries).flatMap(
        ([key, value]): Array<[string, string]> =>
          typeof value === "string" ? [[key, value]] : [],
      ),
    ),
  )
  .nullable()
  .catch(null);

const savedCampaignMappingsSchema = z
  .object({
    campaign_form_mapping: campaignMap,
    campaign_url_mapping: campaignMap,
  })
  .catch({ campaign_form_mapping: null, campaign_url_mapping: null });
