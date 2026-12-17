import type { Action, Insights } from "./response.ts";

/** Lead count from Meta's actions list (lead, leadgen, grouped and *.lead types). */
export function leadsFromActions(actions: Array<Action>): number {
  if (!Array.isArray(actions)) {
    return 0;
  }
  let leads = 0;
  for (const a of actions) {
    const t = String(a?.action_type || "");
    if (
      t === "lead" ||
      t === "leadgen.other" ||
      t === "onsite_conversion.lead_grouped" ||
      t.endsWith(".lead")
    ) {
      leads += Number(a?.value || 0);
    }
  }
  return leads;
}

/**
 * Cost per lead of one insights row: Meta's own lead cost when it reports
 * one, else spend over leads; null without a row or without leads.
 */
export function cplFrom(ins: Insights | null): number | null {
  if (!ins) {
    return null;
  }
  const leadAction = (ins.cost_per_action_type || []).find(
    (a) =>
      [
        "lead",
        "onsite_conversion.lead_grouped",
        "offsite_conversion.fb_pixel_lead",
        "leadgen.other",
      ].includes(String(a.action_type || "")) ||
      String(a.action_type || "").endsWith(".lead"),
  );
  if (leadAction) {
    return Number(leadAction.value);
  }
  const leads = leadsFromActions(ins.actions || []);
  const spend = Number(ins.spend || 0);
  return leads > 0 ? Number((spend / leads).toFixed(2)) : null;
}
