// create_campaign: saves a draft campaign and freezes its recipients. Nothing
// is sent until confirm_and_launch.
import {
  DEFAULT_LEAD_THANKS_TEXT,
  LEAD_OPTIN_TEMPLATE_NAME,
} from "../../_shared/meta-whatsapp.ts";
import { buildAudience } from "../audience/build-audience.ts";
import { reply } from "../respond.ts";
import type { WarmBody, WarmCall } from "../request/warm-call.ts";
import { CONFIRM_PHRASE } from "./confirm-phrase.ts";
import { audienceRequest } from "./preview-audience.ts";

/** Creates the draft and its pending recipients, 200 rows per insert. */
export async function createCampaign(call: WarmCall): Promise<Response> {
  const { admin, body, tenantId, integrationId } = call;
  const { source, manual } = audienceRequest(body);
  const audience = await buildAudience(
    admin,
    tenantId,
    integrationId,
    source,
    manual,
  );
  if (!audience.length) {
    return reply({ error: "no_recipients_after_dedup" }, 400);
  }

  const { data: campaign, error: campErr } = await admin
    .from("wa_warm_campaigns")
    .insert({
      tenant_id: tenantId,
      integration_id: integrationId,
      created_by: call.user.id,
      status: "draft",
      audience_source: source,
      audience_filter: { manual_count: manual.length },
      stats: { total: audience.length, pending: audience.length },
      ...campaignSettings(body),
    })
    .select("*")
    .single();
  if (campErr) {
    throw campErr;
  }

  const rows = audience.map((a) => ({
    campaign_id: campaign.id,
    tenant_id: tenantId,
    phone: a.phone,
    contact_name: a.contact_name,
    entity_type: a.entity_type,
    entity_id: a.entity_id,
    status: "pending",
  }));
  for (let i = 0; i < rows.length; i += 200) {
    const { error } = await admin
      .from("wa_warm_recipients")
      .insert(rows.slice(i, i + 200));
    if (error) {
      throw error;
    }
  }

  return reply({
    success: true,
    campaign,
    recipient_count: audience.length,
    confirm_phrase_required: CONFIRM_PHRASE,
    warning:
      "שליחה מסיבית תתחיל רק אחרי confirm_and_launch עם המשפט המדויק ומספר הנמענים.",
  });
}

/** Name, template, thanks text and pacing, clamped to safe bounds. */
function campaignSettings(body: WarmBody) {
  return {
    name: String(body.name ?? "חימום מספר לידים").trim() || "חימום מספר לידים",
    optin_template_name: String(
      body.optin_template_name ?? LEAD_OPTIN_TEMPLATE_NAME,
    ),
    optin_template_language: String(body.optin_template_language ?? "he"),
    thanks_text:
      String(body.thanks_text ?? DEFAULT_LEAD_THANKS_TEXT).trim() ||
      DEFAULT_LEAD_THANKS_TEXT,
    throttle_min_seconds: Math.max(
      15,
      Number(body.throttle_min_seconds ?? 25) || 25,
    ),
    throttle_max_seconds: Math.max(
      20,
      Number(body.throttle_max_seconds ?? 45) || 45,
    ),
    daily_cap: Math.min(200, Math.max(10, Number(body.daily_cap ?? 80) || 80)),
  };
}
