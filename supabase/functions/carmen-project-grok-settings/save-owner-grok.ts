import { DEFAULT_GROK_HMAC_HEADER } from "../_shared/agent-channel/grok-webhook.ts";
import type { serviceClient } from "../_shared/supabase-clients.ts";
import { HttpError } from "./auth.ts";
import { type GrokPatch, validateGrokPatch } from "./grok-patch.ts";

/** Owner default Grok webhook and optional whatsapp_project_engine on carmen_user_choices. */
export async function saveOwnerGrok(
  sb: ReturnType<typeof serviceClient>,
  userId: string,
  tenantId: string,
  patch: GrokPatch,
  projectEngine: string | null,
): Promise<void> {
  validateGrokPatch(patch);
  if (
    projectEngine !== null &&
    projectEngine !== "claude" &&
    projectEngine !== "grok"
  ) {
    throw new HttpError(400, "whatsapp_project_engine must be claude or grok");
  }

  const { error: upsertErr } = await sb.from("carmen_user_choices").upsert(
    {
      tenant_id: tenantId,
      user_id: userId,
      whatsapp_project_engine: projectEngine,
    },
    { onConflict: "tenant_id,user_id" },
  );
  if (upsertErr) {
    throw new HttpError(500, upsertErr.message);
  }

  if (!patch.url) {
    await sb.rpc("carmen_user_choices_grok_secret_delete", {
      p_tenant_id: tenantId,
      p_user_id: userId,
    });
    const { error } = await sb
      .from("carmen_user_choices")
      .update({
        grok_webhook_url: null,
        grok_webhook_auth: null,
        grok_webhook_signature_header: null,
      })
      .eq("tenant_id", tenantId)
      .eq("user_id", userId);
    if (error) {
      throw new HttpError(500, error.message);
    }
    return;
  }

  const header =
    patch.auth === "hmac"
      ? patch.signatureHeader || DEFAULT_GROK_HMAC_HEADER
      : null;

  const { error: upErr } = await sb
    .from("carmen_user_choices")
    .update({
      grok_webhook_url: patch.url,
      grok_webhook_auth: patch.auth,
      grok_webhook_signature_header: header,
    })
    .eq("tenant_id", tenantId)
    .eq("user_id", userId);
  if (upErr) {
    throw new HttpError(500, upErr.message);
  }

  if (patch.clearSecret) {
    await sb.rpc("carmen_user_choices_grok_secret_delete", {
      p_tenant_id: tenantId,
      p_user_id: userId,
    });
    return;
  }
  if (patch.secret) {
    const { error } = await sb.rpc("carmen_user_choices_grok_secret_set", {
      p_tenant_id: tenantId,
      p_user_id: userId,
      p_secret: patch.secret,
    });
    if (error) {
      throw new HttpError(500, error.message);
    }
    return;
  }
  const { data: last4 } = await sb
    .from("carmen_user_choices")
    .select("grok_webhook_secret_last4")
    .eq("tenant_id", tenantId)
    .eq("user_id", userId)
    .maybeSingle();
  if (!last4?.grok_webhook_secret_last4) {
    throw new HttpError(400, "Paste the webhook secret to save");
  }
}
