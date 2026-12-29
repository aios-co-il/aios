import type { GraphInsight } from "../types.ts";
import {
  ADD_TO_CART_ACTION_TYPE_PRIORITY,
  PURCHASE_ACTION_TYPE_PRIORITY,
} from "../lead-action-types.ts";
import type { InsightActions } from "./action-counts.ts";

/** A row's page views and sales counts. */
export type CommerceCounts = {
  landingPageViews: number;
  lpOrFormViews: number;
  spend: number;
  purchases: number;
  purchaseValue: number;
  addToCart: number;
  roas: number;
};

/** Landing or form views, purchases, cart adds and ROAS of one row. */
export function commerceCounts(
  insight: GraphInsight,
  { allActions, actionTypeSet, sumByTypes, getActionValue }: InsightActions,
): CommerceCounts {
  // Landing page views (website campaigns) vs form opens (Lead Form campaigns).
  const landingPageViews = allActions
    .filter((a) => String(a.action_type || "") === "landing_page_view")
    .reduce((sum, a) => sum + (parseInt(a.value) || 0), 0);
  const formOpens = allActions
    .filter((a) => {
      const type = String(a.action_type || "");
      return type === "leadgen_form_opened" || type === "lead_form_open";
    })
    .reduce((sum, a) => sum + (parseInt(a.value) || 0), 0);
  const leadFormLeads = allActions
    .filter((a) => String(a.action_type || "") === "leadgen_grouped")
    .reduce((sum, a) => sum + (parseInt(a.value) || 0), 0);
  const isLeadFormCampaign = leadFormLeads > 0 || formOpens > 0;

  const spend = parseFloat(insight.spend ?? "") || 0;

  // Pick the first matching action_type (deduplicated) to mirror Ads Manager's
  // "Purchases" column instead of summing duplicate types.
  const pickFirstAvailable = (priority: Array<string>) => {
    for (const type of priority) {
      if (actionTypeSet.has(type)) {
        return [type];
      }
    }
    return [];
  };
  const effectivePurchaseTypes = pickFirstAvailable(
    PURCHASE_ACTION_TYPE_PRIORITY,
  );
  const effectiveAddToCartTypes = pickFirstAvailable(
    ADD_TO_CART_ACTION_TYPE_PRIORITY,
  );
  const purchaseValue = getActionValue(effectivePurchaseTypes);

  return {
    landingPageViews,
    lpOrFormViews: isLeadFormCampaign ? formOpens : landingPageViews,
    spend,
    purchases: sumByTypes(effectivePurchaseTypes),
    purchaseValue,
    addToCart: sumByTypes(effectiveAddToCartTypes),
    roas: spend > 0 ? purchaseValue / spend : 0,
  };
}
