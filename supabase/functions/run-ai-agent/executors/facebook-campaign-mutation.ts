import { z } from "npm:zod@3.25.76";
import { toolInputObjectSchema } from "../tool-input-schemas.ts";
import type { ToolExecutionContext } from "../tool-context.ts";
import { assertCallerCanAccessClient } from "../../_shared/auth-helpers.ts";
import { metaAccountLinksToClient } from "./client-ad-links.ts";
import { resolveClientTenantId } from "./client-tenant.ts";
import { FB_GRAPH_VERSION } from "./meta-api-version.ts";
import { readMetaResponse } from "../meta-response.ts";
import { fbGetToken } from "./meta-token.ts";

type FacebookCampaignMutationArgs = {
  client_id?: string;
  campaign_id?: string;
  status?: "ACTIVE" | "PAUSED";
  level?: "campaign" | "adset" | "ad";
  daily_budget?: number;
  lifetime_budget?: number;
  name_suffix?: string;
};

/** Queues Facebook campaign mutations; duplicate_facebook_campaign first checks the campaign belongs to the client. */
export async function executeFacebookCampaignMutation(
  args: FacebookCampaignMutationArgs,
  context: ToolExecutionContext,
) {
  const input = facebookCampaignMutationInputSchema.parse(args);

  const {
    supabase,
    tenantId,
    agentId,
    callerRole,
    callerPhone,
    actorUserId,
    callerScope,
    name,
  } = context;

  await assertCallerCanAccessClient(supabase, input.client_id, callerScope);
  if (!input.campaign_id) {
    return { error: "campaign_id נדרש" };
  }
  if (
    name === "duplicate_facebook_campaign" &&
    !(await campaignBelongsToClient(
      context,
      input.campaign_id,
      input.client_id,
    ))
  ) {
    return { error: "הקמפיין לא שייך ללקוח הזה — אי אפשר לשכפל אותו" };
  }
  if (
    name === "toggle_facebook_campaign" &&
    input.status !== "ACTIVE" &&
    input.status !== "PAUSED"
  ) {
    return { error: "status חייב להיות ACTIVE או PAUSED" };
  }
  if (
    name === "update_facebook_budget" &&
    args.daily_budget == null &&
    args.lifetime_budget == null
  ) {
    return { error: "daily_budget או lifetime_budget נדרש" };
  }
  const toggleLevel =
    args.level === "ad"
      ? "מודעה"
      : args.level === "adset"
        ? "ad set"
        : "קמפיין";
  const legacyTitles: Record<string, string> = {
    toggle_facebook_campaign:
      input.status === "PAUSED"
        ? `כיבוי ${toggleLevel} FB ${input.campaign_id}`
        : `הדלקת ${toggleLevel} FB ${input.campaign_id}`,
    update_facebook_budget: `שינוי תקציב FB ${input.campaign_id} → ${args.daily_budget ?? args.lifetime_budget}`,
    duplicate_facebook_campaign: `שכפול קמפיין FB ${input.campaign_id}`,
  };
  const { data: aqRow, error: aqErr } = await supabase
    .from("agent_approval_queue")
    .insert({
      tenant_id: tenantId,
      agent_id: agentId || null,
      requested_by: actorUserId,
      action_type: name,
      title: legacyTitles[name] || name,
      description:
        "פעולת mutating על Meta — דורשת אישור משתמש מפורש (תור אישורים)",
      tool_name: name,
      tool_input: args,
      context: {
        caller_role: callerRole,
        caller_phone: callerPhone,
        client_id: input.client_id,
      },
      status: "pending",
      expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
    })
    .select("id")
    .single();
  if (aqErr) {
    throw aqErr;
  }
  return {
    pending_approval: true,
    approval_id: aqRow.id,
    action: name,
    summary: legacyTitles[name] || name,
    instruction_for_carmen:
      'הצג למשתמש בקצרה מה את עומדת לעשות ובקש אישור: "לאשר? (כן/לא)". אל תבצעי כלום עד שיגיע אישור — קוראת ל-execute_pending_approval רק אחרי תשובה חיובית.',
  };
}

/**
 * Whether the campaign's ad account is linked to the client. Toggle and budget
 * approvals are checked when they run (carmen-fb-tools); a duplicate approval
 * runs through fb-campaign-control, which does not, so it is checked here.
 */
async function campaignBelongsToClient(
  context: ToolExecutionContext,
  campaignId: string,
  clientId: string,
): Promise<boolean> {
  const { supabase, tenantId } = context;
  const tokenTenant = await resolveClientTenantId(supabase, clientId, tenantId);
  const token =
    (await fbGetToken(supabase, tokenTenant)) ??
    (tokenTenant === tenantId ? null : await fbGetToken(supabase, tenantId));
  if (!token) {
    throw new Error(
      "campaign_ownership_verification_failed: missing Meta token",
    );
  }

  const res = await fetch(
    `https://graph.facebook.com/${FB_GRAPH_VERSION}/${encodeURIComponent(campaignId)}?fields=account_id`,
    { headers: { Authorization: `Bearer ${token}` } },
  );
  const campaign = await readMetaResponse(res);
  if (
    !res.ok ||
    !campaign.ok ||
    campaign.value?.error ||
    !campaign.value?.account_id
  ) {
    throw new Error(
      "campaign_ownership_verification_failed: invalid Meta response",
    );
  }
  const accountId = campaign.value.account_id;
  return metaAccountLinksToClient(supabase, accountId, clientId);
}

const facebookCampaignMutationInputSchema = toolInputObjectSchema.pipe(
  z.object({
    client_id: z.string(),
    campaign_id: z.string(),
    status: z.string().optional(),
  }),
);
