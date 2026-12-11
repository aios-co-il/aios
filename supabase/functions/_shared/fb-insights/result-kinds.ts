/** Hebrew labels for each stored `result_kind`. Keep in sync with src/lib/facebookResultMetric.ts. */
export const RESULT_KIND_LABELS: Record<string, string> = {
  purchases: "רכישות",
  initiate_checkout: "התחלות תשלום",
  add_to_cart: "הוספות לעגלה",
  add_payment_info: "הוספת פרטי תשלום",
  view_content: "צפיות בתוכן",
  search: "חיפושים",
  leads: "לידים",
  conversations: "שיחות",
  video_views: "צפיות וידאו",
  engagements: "אינטראקציות",
  link_clicks: "קליקים על קישור",
  landing_page_views: "צפיות בדף נחיתה",
};

export interface CampaignResultMetric {
  kind: string;
  label: string;
  /** Equivalent action_types for the same event; the count is the MAX across them. */
  actionTypes: Array<string>;
}

// Ecommerce pixel events a sales campaign can optimize for, keyed by
// promoted_object.custom_event_type. Meta reports one event under several
// action_types, so each list is treated as aliases (MAX, never SUM).
export const ECOMMERCE_RESULT_EVENTS: Record<
  string,
  { kind: string; actionTypes: Array<string> }
> = {
  PURCHASE: {
    kind: "purchases",
    actionTypes: [
      "omni_purchase",
      "offsite_conversion.fb_pixel_purchase",
      "onsite_web_purchase",
      "purchase",
    ],
  },
  INITIATED_CHECKOUT: {
    kind: "initiate_checkout",
    actionTypes: [
      "omni_initiated_checkout",
      "offsite_conversion.fb_pixel_initiate_checkout",
      "onsite_web_initiate_checkout",
      "initiate_checkout",
    ],
  },
  ADD_TO_CART: {
    kind: "add_to_cart",
    actionTypes: [
      "omni_add_to_cart",
      "offsite_conversion.fb_pixel_add_to_cart",
      "onsite_web_add_to_cart",
      "add_to_cart",
    ],
  },
  ADD_PAYMENT_INFO: {
    kind: "add_payment_info",
    actionTypes: [
      "omni_add_payment_info",
      "offsite_conversion.fb_pixel_add_payment_info",
      "add_payment_info",
    ],
  },
  CONTENT_VIEW: {
    kind: "view_content",
    actionTypes: [
      "omni_view_content",
      "offsite_conversion.fb_pixel_view_content",
      "onsite_web_view_content",
      "view_content",
    ],
  },
  SEARCH: {
    kind: "search",
    actionTypes: [
      "omni_search",
      "offsite_conversion.fb_pixel_search",
      "search",
    ],
  },
};
