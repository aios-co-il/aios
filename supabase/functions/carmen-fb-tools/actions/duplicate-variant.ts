import type {
  MetaAd,
  CopyVariant,
  CreatedVariant,
  VariantError,
} from "../contracts.ts";
import { thrownMessage } from "../../_shared/carmen-tools/error.ts";
import {
  applyVariantToAssetFeedSpec,
  applyVariantToObjectStorySpec,
} from "../../_shared/fb-ad-duplicate.ts";
import { fbPost } from "../graph.ts";

/** Where one variant's outcome is recorded. */
export type VariantLog = {
  created: Array<CreatedVariant>;
  errors: Array<VariantError>;
};

/** Create variant i: a new creative with the variant's copy, then a new ad under the source ad set. */
export async function createVariantAd(
  ad: MetaAd,
  creative: MetaAd,
  accountId: string,
  variants: Array<CopyVariant>,
  i: number,
  adStatus: unknown,
  token: string,
  log: VariantLog,
): Promise<void> {
  const { created, errors } = log;
  const variant = variants[i];
  const adName = variant.name || `${ad.name || "Ad"} · v${i + 1}`;
  try {
    const creativeParams: {
      name: string;
      object_story_spec?: object;
      asset_feed_spec?: object;
    } = {
      name: `${creative.name || ad.name || "Creative"} · v${i + 1}`,
    };
    if (creative.object_story_spec) {
      creativeParams.object_story_spec = applyVariantToObjectStorySpec(
        creative.object_story_spec,
        variant,
      );
    } else {
      // Advantage+/dynamic creatives — clone feed assets, swap first body/title only.
      creativeParams.asset_feed_spec = applyVariantToAssetFeedSpec(
        creative.asset_feed_spec,
        variant,
      );
    }

    const cr = await fbPost(
      `act_${accountId}/adcreatives`,
      creativeParams,
      token,
    );
    if (!cr.ok) {
      errors.push({
        index: i,
        stage: "creative",
        variant: adName,
        fb_error: cr.json?.error,
      });
      return;
    }
    const newCreativeId = cr.json.id;
    const ar = await fbPost(
      `act_${accountId}/ads`,
      {
        name: adName,
        adset_id: ad.adset_id,
        creative: { creative_id: newCreativeId },
        status: adStatus === "ACTIVE" ? "ACTIVE" : "PAUSED",
      },
      token,
    );
    if (!ar.ok) {
      errors.push({
        index: i,
        stage: "ad",
        variant: adName,
        creative_id: newCreativeId,
        fb_error: ar.json?.error,
      });
      return;
    }
    created.push({
      index: i,
      ad_id: ar.json.id,
      creative_id: newCreativeId,
      name: adName,
      primary_text: variant.primary_text,
      headline: variant.headline,
      status: adStatus === "ACTIVE" ? "ACTIVE" : "PAUSED",
    });
  } catch (e) {
    errors.push({
      index: i,
      stage: "exception",
      variant: adName,
      error: String(thrownMessage(e) || e),
    });
  }
}
