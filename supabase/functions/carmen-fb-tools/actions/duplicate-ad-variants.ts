import type {
  CopyVariant,
  CreatedVariant,
  VariantError,
} from "../contracts.ts";
import { thrownMessage } from "../../_shared/carmen-tools/error.ts";
import type { FbActionCtx, FbActionResult } from "./context.ts";
import { err } from "../http.ts";
import { fbGet } from "../graph.ts";
import {
  normalizeAdCopyVariants,
  summarizeSourceAd,
} from "../../_shared/fb-ad-duplicate.ts";
import { createVariantAd } from "./duplicate-variant.ts";
import { updateVariantBudget } from "./variant-budget.ts";

export async function duplicateAdVariants(
  ctx: FbActionCtx,
): Promise<FbActionResult> {
  const { body, token } = ctx;
  // Clone source ad N times under the same ad set, new creatives with copy variants.
  // Preserves page / media / lead form from source creative. New ads default PAUSED.
  const {
    source_ad_id,
    daily_budget,
    budget_level = "campaign",
    status: adStatus = "PAUSED",
  } = body;
  if (!source_ad_id) {
    return err("source_ad_id required");
  }

  let variants: Array<CopyVariant>;
  try {
    variants = normalizeAdCopyVariants(body);
  } catch (e) {
    return err(String(thrownMessage(e) || e), 400);
  }

  const ad = await fbGet(
    source_ad_id,
    "id,name,adset_id,campaign_id,account_id,status,effective_status,creative{id,name,object_story_spec,asset_feed_spec,effective_object_story_id}",
    token,
  );
  if (ad?.error) {
    return err("source_ad_unavailable", 400, { fb_error: ad.error });
  }
  if (!ad?.adset_id) {
    return err("source_ad_missing_adset", 400, { ad_id: source_ad_id });
  }
  if (!ad?.account_id) {
    return err("source_ad_missing_account", 400, { ad_id: source_ad_id });
  }

  const creative = ad.creative || {};
  if (!creative?.id) {
    return err("source_creative_unavailable", 400, {
      ad_id: source_ad_id,
    });
  }
  if (!creative.object_story_spec && !creative.asset_feed_spec) {
    return err("source_creative_unsupported", 400, {
      ad_id: source_ad_id,
      creative_id: creative.id,
      hint: "Creative has neither object_story_spec nor asset_feed_spec — cannot clone copy safely",
    });
  }

  const accountId = String(ad.account_id).replace(/^act_/, "");
  const sourceSummary = summarizeSourceAd(ad, creative);
  const created: Array<CreatedVariant> = [];
  const errors: Array<VariantError> = [];

  for (let i = 0; i < variants.length; i++) {
    await createVariantAd(
      ad,
      creative,
      accountId,
      variants,
      i,
      adStatus,
      token,
      {
        created,
        errors,
      },
    );
  }

  const budget_update = await updateVariantBudget(
    ad,
    daily_budget,
    budget_level,
    token,
  );

  if (!created.length) {
    return err("duplicate_ad_variants_failed", 400, {
      source: sourceSummary,
      errors,
    });
  }
  return {
    source: sourceSummary,
    created_count: created.length,
    requested_count: variants.length,
    created,
    errors: errors.length ? errors : undefined,
    budget_update,
    note: "New ads reuse source ad set + media/lead form; copy text/headline changed per variant. Default status PAUSED.",
  };
}
