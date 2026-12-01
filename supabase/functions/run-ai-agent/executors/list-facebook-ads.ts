import { toolInputObjectSchema } from "../tool-input-schemas.ts";
import { z } from "npm:zod@3.25.76";
import { optionalToolTextSchema } from "../tool-input-schemas.ts";
import type { ToolExecutionContext } from "../tool-context.ts";
import { assertCallerCanAccessClient } from "../../_shared/auth-helpers.ts";
import { fbAnalyzeCampaignInline } from "./campaign-analysis.ts";

type ListFacebookAdsArgs = { client_id: string; campaign_id: string };

/** Preserves the existing list_facebook_ads executor and side-effect order. */
export async function executeListFacebookAds(
  args: ListFacebookAdsArgs,
  context: ToolExecutionContext,
) {
  const input = listFacebookAdsInputSchema.parse(args);

  const { supabase, tenantId, callerScope } = context;

  await assertCallerCanAccessClient(
    supabase,
    input.client_id ?? "",
    callerScope,
  );
  if (!args.campaign_id) {
    return { error: "campaign_id_required" };
  }
  const analysis = await fbAnalyzeCampaignInline(
    supabase,
    tenantId,
    input.client_id ?? "",
    args.campaign_id,
  );
  if (analysis?.error) {
    return analysis;
  }
  return {
    campaign_id: args.campaign_id,
    campaign_name: analysis.campaign?.name || null,
    count: (analysis.ads || []).length,
    ads: analysis.ads || [],
    instruction_for_carmen:
      "מייני לפי cpl_7d. להדלקת מודעות נבחרות בלבד — toggle_facebook_campaign עם campaign_id=<ad_id>, level=ad, status=ACTIVE אחרי אישור. לשכפול מודעה מנצחת עם קופי חדש — inspect_facebook_ad ואז fb_duplicate_ad_variants (דורש אישור).",
  };
}

/** Fields consumed by listFacebookAds; parse once before executing the tool. */
const listFacebookAdsInputSchema = toolInputObjectSchema.pipe(
  z.object({
    client_id: optionalToolTextSchema,
  }),
);
