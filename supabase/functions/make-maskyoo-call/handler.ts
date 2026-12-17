import { getText } from "../_shared/provider-json.ts";
// make-maskyoo-call: a signed-in user's click-to-call through the tenant's
// Maskyoo account. Maskyoo rings the user's phone and connects it to the
// destination; every attempt is logged in call_logs.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import {
  type CallParties,
  logInitiatedCall,
  logUnconfiguredCall,
  markCallFailed,
  saveProviderCallId,
} from "./call-log.ts";
import { callerUserId } from "./caller.ts";
import { corsHeaders, json } from "./http.ts";
import { requestClick2Call } from "./maskyoo-api.ts";
import { refuseOutsideTenant } from "./tenant-gate.ts";

/** Handles one request: preflight, then the call. */
export async function handleMakeMaskyooCall(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }
  try {
    return await placeCall(req);
  } catch (error) {
    console.error("make-maskyoo-call error:", error);
    return json({ error: "Internal error" }, 500);
  }
}

/** Checks the caller and settings, logs the call and asks Maskyoo to place it. */
async function placeCall(req: Request): Promise<Response> {
  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );
  const userId = await callerUserId(req);
  if (userId instanceof Response) {
    return userId;
  }

  const { to_number, lead_id, client_id, tenant_id, from_number } =
    await req.json();
  if (!to_number || !tenant_id) {
    return json({ error: "Missing required fields" }, 400);
  }
  const parties: CallParties = {
    tenant_id,
    lead_id: lead_id || null,
    client_id: client_id || null,
    caller_user_id: userId,
    to_number,
  };
  const refused = await refuseOutsideTenant(supabase, parties);
  if (refused) {
    return refused;
  }

  const { data: settings } = await supabase
    .from("maskyoo_settings")
    .select("*")
    .eq("tenant_id", tenant_id)
    .eq("is_active", true)
    .maybeSingle();
  if (!settings) {
    const callLog = await logUnconfiguredCall(supabase, parties);
    return json(
      {
        error: "Maskyoo not configured",
        message: "יש להגדיר את אינטגרציית Maskyoo לפני ביצוע שיחות",
        call_log: callLog,
      },
      422,
    );
  }

  // The user's personal phone: telephony_settings first, then Maskyoo's default.
  const { data: telSettings } = await supabase
    .from("telephony_settings")
    .select("personal_phone, virtual_number")
    .eq("tenant_id", tenant_id)
    .eq("user_id", userId)
    .maybeSingle();
  const userPhone =
    from_number || telSettings?.personal_phone || settings.default_user_phone;
  if (!userPhone) {
    return json(
      {
        error: "Missing user phone",
        message: "יש להגדיר מספר אישי בהגדרות הטלפוניה או ב-Maskyoo",
      },
      400,
    );
  }

  const callLog = await logInitiatedCall(supabase, parties, userPhone);
  const answer = await requestClick2Call(settings, userPhone, to_number);
  if (!answer.ok) {
    await markCallFailed(supabase, callLog.id, answer.data);
    return json(
      {
        error: "Maskyoo call failed",
        details: answer.data,
        call_log: callLog,
      },
      502,
    );
  }

  const callUuid =
    getText(answer.data, "result", "call_uuid") ||
    getText(answer.data, "call_uuid") ||
    null;
  if (callUuid) {
    await saveProviderCallId(supabase, callLog.id, callUuid);
  }
  return json(
    {
      success: true,
      call_log: { ...callLog, provider_call_id: callUuid },
      maskyoo_response: answer.data,
    },
    200,
  );
}
