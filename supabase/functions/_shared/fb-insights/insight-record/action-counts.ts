/** One action of an insights row, deduplicated across actions and conversions. */
export type InsightAction = { action_type: string; value: string };

/** A row's actions with the sums the lead and result counting read. */
export type InsightActions = {
  allActions: Array<InsightAction>;
  actionTypeSet: Set<string>;
  /** Sum of the counts of these action types. */
  sumByTypes: (types: Array<string>) => number;
  /** Sum of the `action_values` of these action types. */
  getActionValue: (types: Array<string>) => number;
};

/**
 * Deduplicate the row's actions: FB often returns the same event (e.g.
 * leadgen_grouped, offsite_conversion.fb_pixel_lead) in BOTH insight.actions
 * AND insight.conversions. Summing both arrays doubles the count, so each
 * action_type keeps the MAX across both arrays, matching Ads Manager "Results".
 */
export function insightActions(insight: any): InsightActions {
  const _actionCountMap = new Map<string, number>();
  for (const a of [
    ...(insight.actions ?? []),
    ...(insight.conversions ?? []),
  ]) {
    const t = String(a.action_type || "");
    const v = parseInt(a.value) || 0;
    _actionCountMap.set(t, Math.max(_actionCountMap.get(t) ?? 0, v));
  }
  const allActions = Array.from(_actionCountMap.entries()).map(
    ([action_type, value]) => ({ action_type, value: String(value) }),
  );
  const actionValues = insight.action_values ?? [];
  const actionTypeSet = new Set(
    allActions.map((a: any) => String(a.action_type || "")),
  );

  const getActionValue = (actionTypes: Array<string>) =>
    actionValues
      .filter((a: any) => actionTypes.includes(String(a.action_type || "")))
      .reduce((sum: number, a: any) => sum + (parseFloat(a.value) || 0), 0);

  // Lead counting — objective-aware, matches Facebook Ads Manager "Results".
  // CRITICAL: never sum aggregate `lead` with specific lead types — FB's `lead`
  // is itself an aggregate of leadgen + pixel + messaging, so that double counts.
  const sumByTypes = (types: Array<string>) =>
    allActions
      .filter((a: any) => types.includes(String(a.action_type || "")))
      .reduce((sum: number, a: any) => sum + (parseInt(a.value) || 0), 0);

  return { allActions, actionTypeSet, sumByTypes, getActionValue };
}
