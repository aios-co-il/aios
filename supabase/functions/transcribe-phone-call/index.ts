// Turns a phone call's recording into text for the member who asked, and keeps neither of them.
import {
  transcribeClaimRefusal,
  transcribeDailyLimit,
} from "../_shared/carmen/voice-access.ts";
import { corsHeaders, json } from "../_shared/http/cors-json.ts";
import { OrgKeyMissingError } from "../_shared/org-keys/missing-key.ts";
import { type DbClient, serviceClient } from "../_shared/supabase-clients.ts";
import { getCaller } from "../_shared/userKey.ts";
import { callerTenant } from "../_shared/voice/live-correction/caller-tenant.ts";
import { handlePhoneCall } from "./handler.ts";
import { transcribeCall } from "./transcribe-call.ts";

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }
  if (request.method !== "POST") {
    return json({ error: "method_not_allowed" }, 405);
  }

  try {
    const supabase = serviceClient();
    return await handlePhoneCall(request, {
      caller: getCaller,
      tenantOf: (userId, requested) =>
        callerTenant(supabase, userId, requested),
      refusal: (userId) => claimTranscription(supabase, userId),
      transcribe: (path, tenantId) => transcribeCall(supabase, path, tenantId),
      remove: (path) => removeFile(supabase, path),
    });
  } catch (e) {
    console.error("[transcribe-phone-call] failed", e);
    return e instanceof OrgKeyMissingError
      ? json({ error: e.code, message: e.message }, 403)
      : json({ error: "transcription_failed" }, 502);
  }
});

/** Takes one of the user's transcriptions of the day, the quota dictation counts in too. */
async function claimTranscription(supabase: DbClient, userId: string) {
  const { data, error } = await supabase.rpc("claim_voice_transcription", {
    p_user_id: userId,
    p_daily_limit: transcribeDailyLimit(Deno.env.get("TRANSCRIBE_DAILY_LIMIT")),
  });
  if (error) {
    throw new Error(`claim_voice_transcription failed: ${error.message}`);
  }
  return transcribeClaimRefusal(data);
}

async function removeFile(supabase: DbClient, path: string): Promise<void> {
  const { error } = await supabase.storage.from("recordings").remove([path]);
  if (error) {
    throw new Error(`removing the call's file failed: ${error.message}`);
  }
}
