import { toolInputObjectSchema } from "../tool-input-schemas.ts";
import { z } from "npm:zod@3.25.76";
import type { ToolExecutionContext } from "../tool-context.ts";
import {
  AccessDeniedError,
  assertCallerCanAccessClient,
} from "../../_shared/auth-helpers.ts";
import {
  CAMPAIGN_NOT_OF_CLIENT,
  fbAnalyzeCampaignInline,
} from "./campaign-analysis.ts";

type AnalyzeFacebookCampaignArgs = {
  client_id: string;
  campaign_id: string;
};

/** Runs the analyze_facebook_campaign tool after checking the caller can reach the client. */
export async function executeAnalyzeFacebookCampaign(
  args: AnalyzeFacebookCampaignArgs,
  context: ToolExecutionContext,
) {
  const input = analyzeFacebookCampaignInputSchema.parse(args);

  const { supabase, tenantId, callerScope } = context;

  await assertCallerCanAccessClient(supabase, input.client_id, callerScope);
  if (!input.campaign_id) {
    return { error: "campaign_id_required" };
  }
  // tenant-scope: the tool client narrows clients to the caller's tenant and the agencies shared with it.
  const { data: client, error: clientError } = await supabase
    .from("clients")
    .select("tenant_id")
    .eq("id", input.client_id)
    .maybeSingle();
  if (clientError) {
    throw clientError;
  }
  if (!client) {
    throw new AccessDeniedError("הלקוח לא נמצא או מחוץ להרשאה שלך");
  }
  // Prefer live inline analysis (includes ad-level CPL). Fall back to edge fn if present.
  const inline = await fbAnalyzeCampaignInline(
    supabase,
    tenantId,
    input.client_id,
    input.campaign_id,
  );
  // The fallback below cannot check that the campaign is the client's, so it
  // serves managers only; an ownership refusal is final for everyone.
  if (
    !inline.error ||
    inline.error === CAMPAIGN_NOT_OF_CLIENT ||
    !callerScope.isManagerRole
  ) {
    return inline;
  }
  const fnUrl = `${Deno.env.get("SUPABASE_URL")}/functions/v1/fb-campaign-analyze`;
  const res = await fetch(fnUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")}`,
    },
    body: JSON.stringify({
      tenant_id: client.tenant_id,
      client_id: input.client_id,
      campaign_id: input.campaign_id,
    }),
  });
  const json = await res.json().catch(() => ({}));
  if (res.ok) {
    return { ...json, source: json.source || "fb-campaign-analyze" };
  }
  // Surface a clear error instead of opaque "Requested function was not found"
  if (res.status === 404 || /not found/i.test(JSON.stringify(json))) {
    return inline?.error
      ? {
          error: "analyze_failed",
          details: inline,
          hint: "fb-campaign-analyze edge function missing and live Meta read failed",
        }
      : {
          error: "analyze_failed",
          details: json,
          hint: "fb-campaign-analyze not deployed",
        };
  }
  return inline?.error
    ? { error: "analyze_failed", details: inline }
    : { error: "analyze_failed", details: json };
}

const analyzeFacebookCampaignInputSchema = toolInputObjectSchema.pipe(
  z.object({
    client_id: z.string(),
    campaign_id: z.string(),
  }),
);
