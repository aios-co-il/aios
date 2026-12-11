import type { FbAction } from "./context.ts";
import { createAd } from "./create-ad.ts";
import { createAdset } from "./create-adset.ts";
import { createCampaign } from "./create-campaign.ts";
import { createCreativeFromMedia } from "./create-creative-from-media.ts";
import { duplicateAdVariants } from "./duplicate-ad-variants.ts";
import { replaceLeadForm } from "./replace-lead-form.ts";
import { toggleStatus } from "./toggle-status.ts";
import { updateBudget } from "./update-budget.ts";

/** Every action, by the name callers send in `action`. */
export const FB_ACTIONS: Record<string, FbAction> = {
  create_campaign: createCampaign,
  create_adset: createAdset,
  create_ad: createAd,
  create_creative_from_media: createCreativeFromMedia,
  replace_lead_form: replaceLeadForm,
  update_budget: updateBudget,
  pause: toggleStatus,
  resume: toggleStatus,
  duplicate_ad_variants: duplicateAdVariants,
};
