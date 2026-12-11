import type { Json } from "../../_shared/database.types.ts";
import type { DbClient } from "../../_shared/supabase-clients.ts";
import type { JsonRecord } from "../payload/pick-obj.ts";
import { ok } from "../payload/respond.ts";
import { checkWebhookSecret, recordSecretCheck } from "../webhook-secret.ts";
import type { LineRow } from "./find-line.ts";

/**
 * Checks the call's secret against the line's: adopts the first one a line
 * without a secret sees, records the outcome, and answers a mismatch.
 */
export async function checkLineSecret(
  supabase: DbClient,
  integ: LineRow,
  settings: JsonRecord,
  headerSecret: string,
  instanceId: Json,
): Promise<Response | null> {
  const secretCheck = checkWebhookSecret(
    String(settings.webhook_secret || ""),
    headerSecret,
  );

  // Auto-heal: if DB has no secret yet, accept the first webhook secret we see and persist it.
  if (secretCheck === "adopt") {
    const merged = {
      ...settings,
      webhook_secret: headerSecret,
      webhook_error: null,
    };
    await supabase
      .from("tenant_integrations")
      .update({ settings: merged })
      .eq("id", integ.id);
    console.log("Auto-healed webhook_secret for instance", instanceId);
  } else {
    await recordSecretCheck(
      supabase,
      { id: integ.id, tenant_id: integ.tenant_id, settings },
      secretCheck,
      Date.now(),
    ).catch((err) => console.error("manus-wa-webhook:", err));
  }
  if (secretCheck === "mismatch") {
    // ACK 200 so Manus doesn't disable the webhook; the settings page shows
    // settings.webhook_error so the tenant can resync the secret.
    console.error(
      "Webhook secret mismatch for instance",
      instanceId,
      "received secret:",
      headerSecret ? `${headerSecret.slice(0, 6)}…` : "(none)",
    );
    return ok({ received: true, ignored: "secret_mismatch" }, 200);
  }
  return null;
}
