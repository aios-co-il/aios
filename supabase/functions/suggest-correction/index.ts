// A fix for what a signed-in member is typing, shown under the text box for them to accept.
import { corsHeaders, json } from "../_shared/http/cors-json.ts";
import { serviceClient } from "../_shared/supabase-clients.ts";
import { getCaller } from "../_shared/userKey.ts";
import { callerTenant } from "../_shared/voice/live-correction/caller-tenant.ts";
import { correctText } from "../_shared/voice/live-correction/correct-text.ts";
import { correctionLinks } from "../_shared/voice/live-correction/correction-chain.ts";
import { liveCorrectionOn } from "../_shared/voice/live-correction/enabled.ts";
import { voiceNoteHints } from "../_shared/voice/voice-note-hints.ts";
import { withinDailyLimit } from "./daily-limit.ts";
import { handleSuggestion } from "./handler.ts";

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }
  if (request.method !== "POST") {
    return json({ error: "method_not_allowed" }, 405);
  }

  try {
    const supabase = serviceClient();
    return await handleSuggestion(request, {
      caller: getCaller,
      tenantOf: (userId, requested) =>
        callerTenant(supabase, userId, requested),
      enabled: liveCorrectionOn,
      withinDailyLimit: (tenantId) => withinDailyLimit(supabase, tenantId),
      correct: async (text, tenantId) => {
        const { knownNames } = await voiceNoteHints(supabase, tenantId);
        return await correctText(
          text,
          { source: "typed", knownNames, tenantId },
          { links: await correctionLinks(supabase, tenantId) },
        );
      },
    });
  } catch (e) {
    console.error("[suggest-correction] failed", e);
    return json({ error: "suggestion_failed" }, 500);
  }
});
