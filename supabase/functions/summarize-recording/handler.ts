// Summarizes a meeting for a client, lead, staff member or agency the caller
// can see: the org's Claude thread or Cursor Direct when configured, else the
// model, in the background for a recording (AIO-581) and inline for pasted notes.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { dispatchMeetingSummary } from "../_shared/meeting-summary/dispatch.ts";
import { mediaKeys, requireKey } from "../_shared/org-keys/media-keys.ts";
import { serviceClient } from "../_shared/supabase-clients.ts";
import { callerMayUseTenant } from "./caller-access.ts";
import { cursorSummaryResponse } from "./cursor-outcome.ts";
import { corsHeaders, json } from "./http.ts";
import { buildFocusPrompt, loadRecordingInfo } from "./request-context.ts";
import { loadSummaryTarget } from "./summary-target.ts";
import { writeOnModel } from "./model-summary.ts";

const VALID_TARGET_TYPES = new Set(["client", "lead", "campaigner", "agency"]);

/** The function's request handler; every failure answers 500 with its message. */
export async function handleSummarize(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }
  try {
    return await summarize(req);
  } catch (error) {
    console.error("Error:", error);
    return json(
      { error: error instanceof Error ? error.message : "Unknown error" },
      500,
    );
  }
}

/** Checks the caller and the request, then hands the summary off or writes it. */
async function summarize(req: Request): Promise<Response> {
  const authHeader = req.headers.get("Authorization");
  if (!authHeader) {
    throw new Error("Missing authorization");
  }
  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_ANON_KEY")!,
    { global: { headers: { Authorization: authHeader } } },
  );
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) {
    throw new Error("Unauthorized");
  }

  const {
    recording_id,
    transcript,
    focus_points,
    custom_focus,
    target_type,
    target_id,
    tenant_id,
  } = await req.json();
  if (!(await callerMayUseTenant(serviceClient(), tenant_id, user.id))) {
    console.warn("[summarize-recording] caller outside tenant", {
      userId: user.id,
      tenantId: tenant_id,
    });
    return json({ error: "Forbidden" }, 403);
  }
  if (!transcript || !transcript.trim()) {
    throw new Error("נא להזין תמלול או הערות מהפגישה");
  }
  if (!VALID_TARGET_TYPES.has(target_type) || !target_id) {
    throw new Error("נא לבחור לקוח, ליד, איש צוות או סוכנות לשיוך הסיכום");
  }

  const recordingInfo = await loadRecordingInfo(supabase, recording_id);
  const focusPrompt = buildFocusPrompt(focus_points, custom_focus);
  const target = await loadSummaryTarget(
    supabase,
    target_type,
    target_id,
    tenant_id,
  );
  if (!target.name) {
    throw new Error("יעד הסיכום לא נמצא או אינו נגיש");
  }

  const admin = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );
  const dispatched = recording_id
    ? await dispatchMeetingSummary(admin, {
        tenantId: tenant_id,
        userId: user.id,
        recordingId: recording_id,
        transcript,
        recordingInfo,
        focusPrompt,
        targetType: target_type,
        targetId: target_id,
        targetName: target.name,
        clientId: target_type === "client" ? target_id : null,
        briefSource: "zoom_meeting",
        createdBy: user.id,
        manual: true,
      })
    : { ok: false as const, reason: "not_configured" as const };
  const cursorResponse = cursorSummaryResponse(dispatched, corsHeaders);
  if (cursorResponse) {
    return cursorResponse;
  }

  // The caller's place in the tenant was checked above.
  const keys = await mediaKeys(admin, tenant_id);
  return await writeOnModel({
    openaiKey: requireKey(keys, "OpenAI"),
    ownKeys: keys.ownKeys,
    tenantId: tenant_id,
    userId: user.id,
    recordingId: recording_id ?? null,
    transcript,
    recordingInfo,
    focusPrompt,
    targetType: target_type,
    targetId: target_id,
    targetName: target.name,
    targetAgencyId: target.agencyId,
  });
}
