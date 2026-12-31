/** org-voice-agent: prepares an org's own voice agent. See handler.ts. */
import { isSuperAdminUser } from "../_shared/auth/tenant-access.ts";
import { bearerToken, callerUserId } from "../_shared/automation-run-auth.ts";
import { corsHeaders, json } from "../_shared/http/cors-json.ts";
import { ownSavedSettings } from "../_shared/org-keys/key-settings.ts";
import {
  readOrgVoiceAgent,
  saveOrgVoiceAgent,
} from "../_shared/org-voice-agent/store.ts";
import { serviceClient } from "../_shared/supabase-clients.ts";
import { handleOrgVoiceAgent } from "./handler.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return json({ error: "method_not_allowed" }, 405);
  }
  const db = serviceClient();
  const { status, body } = await handleOrgVoiceAgent(
    await req.json().catch(() => null),
    {
      caller: () =>
        callerUserId(db, bearerToken(req.headers.get("Authorization"))),
      isSuperAdmin: (userId) => isSuperAdminUser(db, userId),
      savedSettings: (tenantId) => ownSavedSettings(db, tenantId),
      savedAgent: (tenantId) => readOrgVoiceAgent(db, tenantId),
      save: (tenantId, agent) => saveOrgVoiceAgent(db, tenantId, agent),
      template: {
        apiKey: Deno.env.get("ELEVENLABS_API_KEY")?.trim() ?? "",
        agentId: Deno.env.get("ELEVENLABS_CARMEN_AGENT_ID")?.trim() ?? "",
      },
      fetcher: fetch,
    },
  );
  return json(body, status);
});
