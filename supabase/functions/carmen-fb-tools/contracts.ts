import type { Json } from "../_shared/database.types.ts";

/** Fields shared by the supported Meta authoring requests. */
export interface FbRequest {
  action?: string;
  confirmed?: unknown;
  tenant_id?: string;
  client_id?: string;
  name?: string;
  objective?: string;
  special_ad_categories?: Array<string>;
  status?: string;
  daily_budget?: number | string;
  lifetime_budget?: number | string;
  campaign_id?: string;
  billing_event?: string;
  optimization_goal?: string;
  targeting?: Json;
  start_time?: string;
  end_time?: string;
  adset_id?: string;
  creative_id?: string;
  media_id?: string;
  page_id?: string;
  message?: string;
  link?: string;
  call_to_action_type?: string;
  lead_form_id?: string;
  source_ad_id?: string;
  budget_level?: string;
  entity_id?: string;
  ad_id?: string;
  new_form_id?: string;
  variants?: unknown;
}

/** The copy fields returned by the existing variant normalizer. */
export interface CopyVariant {
  name?: string;
  primary_text?: string;
  headline?: string;
  description?: string;
}

/** Meta's story document stays opaque except for form bindings we change. */
export interface StorySpec {
  link_data?: {
    call_to_action?: { type?: string; value?: { lead_gen_form_id?: string } };
  };
  video_data?: {
    call_to_action?: { type?: string; value?: { lead_gen_form_id?: string } };
  };
}

/** Source ad/creative fields requested from Graph. Other provider fields stay on the wire. */
export interface MetaAd {
  id?: string;
  name?: string;
  adset_id?: string;
  campaign_id?: string;
  account_id?: string;
  error?: { code?: unknown; message?: unknown };
  creative?: MetaAd;
  object_story_spec?: StorySpec;
  asset_feed_spec?: object;
}

export interface CreatedVariant {
  index: number;
  ad_id?: string;
  creative_id?: string;
  name: string;
  primary_text?: string;
  headline?: string;
  status: string;
}

export interface VariantError {
  index: number;
  stage: string;
  variant: string;
  creative_id?: string;
  fb_error?: { code?: unknown; message?: unknown };
  error?: string;
}

export interface BudgetUpdate {
  entity_id: string;
  level: string;
  daily_budget?: number;
  ok: boolean;
  fb_error?: { code?: unknown; message?: unknown };
}

/** Link creative parameters accepted by Meta. */
export type MetaLinkData = {
  message: string;
  link: string;
  call_to_action: {
    type: string;
    value: { lead_gen_form_id: string } | { link: string };
  };
  image_hash?: string;
};
