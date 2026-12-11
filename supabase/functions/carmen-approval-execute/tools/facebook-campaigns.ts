import { invokeEdgeFn } from "../edge.ts";
import {
  recordOutcome,
  refuseInput,
  toolInput,
  type ApprovalRun,
} from "../run.ts";

/** Legacy Meta: toggle_facebook_campaign → carmen-fb-tools pause/resume. */
export async function toggleFacebookCampaign(
  run: ApprovalRun,
): Promise<Response> {
  const inp = toolInput(run);
  const entity_id = inp.campaign_id || inp.entity_id;
  const status = String(inp.status || "").toUpperCase();
  if (!entity_id || !["ACTIVE", "PAUSED"].includes(status)) {
    return await refuseInput(run, "invalid_toggle_input");
  }
  const r = await invokeEdgeFn("carmen-fb-tools", {
    tenant_id: run.row.tenant_id,
    action: status === "PAUSED" ? "pause" : "resume",
    confirmed: true,
    entity_id,
    client_id: inp.client_id,
    approval_id: run.approvalId,
  });
  return await recordOutcome(run, r.ok, r.json);
}

/** Legacy Meta: duplicate_facebook_campaign → fb-campaign-control. */
export async function duplicateFacebookCampaign(
  run: ApprovalRun,
): Promise<Response> {
  const inp = toolInput(run);
  if (!inp.campaign_id) {
    return await refuseInput(run, "missing_campaign_id");
  }
  const r = await invokeEdgeFn("fb-campaign-control", {
    tenant_id: run.row.tenant_id,
    action: "duplicate",
    campaign_id: inp.campaign_id,
    name_suffix: inp.name_suffix,
    confirmed: true,
  });
  return await recordOutcome(run, r.ok, r.json);
}
