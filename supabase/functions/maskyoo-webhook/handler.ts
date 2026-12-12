/**
 * Public webhook to receive real-time call events from Maskyoo.
 * Configure URL in Maskyoo as: https://<project>.supabase.co/functions/v1/maskyoo-webhook?tenant_id=<UUID>&secret=<SECRET>
 */
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { normalizePhone } from "../_shared/telephony/phone.ts";
import { saveCallLog } from "./call-log.ts";
import { findCallTarget } from "./call-target.ts";
import { registerCalledNumber } from "./known-number.ts";
import { logReceived, readHookParams } from "./params.ts";
import { corsHeaders, respondBare, respondJson } from "./respond.ts";

/** Answers one Maskyoo call event. */
export async function handleMaskyooHook(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );
    const url = new URL(req.url);
    const params = await readHookParams(req, url);
    logReceived(req, url, params);

    const tenant_id = params.tenant_id;
    const secret = params.secret;
    if (!tenant_id) {
      return respondBare(400, { error: "tenant_id required" });
    }

    const { data: settings } = await supabase
      .from("maskyoo_settings")
      .select("*")
      .eq("tenant_id", tenant_id)
      .maybeSingle();
    if (!settings) {
      return respondBare(404, { error: "Tenant not configured", tenant_id });
    }
    if (settings.webhook_secret && settings.webhook_secret !== secret) {
      return respondBare(403, { error: "Invalid secret" });
    }

    const uniqueid =
      params.cdr_uniqueid || params.call_uuid || params.uniqueid || params.uuid;
    if (!uniqueid) {
      return respondBare(200, { ok: true, ignored: true });
    }

    // Maskyoo template:
    //   cli           = caller (the person who called in)
    //   maskyoo       = the Maskyoo DID that was dialled (this is what we want!)
    //   destination   = the real number Maskyoo forwarded the call to (our staff)
    //   name          = the label configured for this DID inside Maskyoo
    const callerPhone = normalizePhone(
      params.cdr_ani || params.from || params.cli_unformatted || params.cli,
    );
    const maskyooDid = normalizePhone(
      params.maskyoo_unformatted ||
        params.maskyoo ||
        params.cdr_ddi ||
        params.to,
    );
    const forwardedTo = normalizePhone(
      params.destination_unformatted || params.destination,
    );

    const target = await findCallTarget(supabase, tenant_id, callerPhone);
    if (maskyooDid) {
      const known = await registerCalledNumber(
        supabase,
        tenant_id,
        maskyooDid,
        params,
      );
      if (known.ignored) {
        return respondBare(200, {
          ok: true,
          ignored: true,
          reason: "number_ignored",
        });
      }
      if (known.client_id && !target.client_id) {
        target.client_id = known.client_id;
      }
    }

    const { data: tenantUser } = await supabase
      .from("tenant_users")
      .select("user_id")
      .eq("tenant_id", tenant_id)
      .order("created_at", { ascending: true })
      .limit(1)
      .maybeSingle();
    if (!tenantUser?.user_id) {
      console.error("maskyoo-webhook save blocked: no tenant user", {
        tenant_id,
      });
      return respondBare(422, { error: "No tenant user found", tenant_id });
    }

    const saveError = await saveCallLog(supabase, {
      tenant_id,
      uniqueid,
      callerUserId: tenantUser.user_id,
      forwardedTo,
      target,
      params,
    });
    if (saveError) {
      console.error("maskyoo-webhook save error:", saveError);
      return respondBare(500, {
        error: "Failed to save call log",
        details: saveError.message,
      });
    }

    return respondJson(200, { ok: true });
  } catch (error) {
    console.error("maskyoo-webhook error:", error);
    return respondJson(500, { error: (error as Error).message });
  }
}
