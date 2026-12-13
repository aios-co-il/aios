// Auto-creates a Google Calendar event for a newly-created task.
// Called as a background fire-and-forget from run-ai-agent after `create_task`.
// Uses service role — no user JWT required.
// Route: POST /functions/v1/create-task-calendar-event
// Body:  { task_id: string }
// Auth:  Authorization: Bearer <SUPABASE_SERVICE_ROLE_KEY>
import {
  createClient,
  type SupabaseClient,
} from "https://esm.sh/@supabase/supabase-js@2.75.0";
import { corsHeaders, json } from "../_shared/http/cors-json.ts";
import { liveAccessToken, resolveCalendarUser } from "./calendar-user.ts";
import { createCalendarEvent, taskEvent } from "./task-event.ts";

/** The function's request handler: service role only. */
export async function handleCreateTaskEvent(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

  // Verify caller uses service role key
  const authHeader = req.headers.get("Authorization") ?? "";
  if (!authHeader.startsWith("Bearer ") || authHeader.slice(7) !== serviceKey) {
    return json({ error: "Unauthorized" }, 401);
  }

  try {
    const { task_id } = await req.json();
    if (!task_id) {
      return json({ error: "task_id is required" }, 400);
    }
    return await syncTask(createClient(supabaseUrl, serviceKey), task_id);
  } catch (err) {
    console.error("[create-task-calendar-event] Error:", err);
    return json(
      { error: (err as { message?: string })?.message ?? "Unknown error" },
      500,
    );
  }
}

/** Creates the task's event on its user's calendar and stores the event id on the task. */
async function syncTask(
  supabase: SupabaseClient,
  taskId: string,
): Promise<Response> {
  const { data: task, error: taskErr } = await supabase
    .from("tasks")
    .select(
      "id, tenant_id, title, notes, due_date, due_time, duration_minutes, campaigner_id, client_id, google_calendar_event_id",
    )
    .eq("id", taskId)
    .single();
  if (taskErr || !task) {
    return json({ error: "Task not found", details: taskErr?.message }, 404);
  }
  // Only sync tasks that have both due_date and due_time
  if (!task.due_date || !task.due_time) {
    return json({ skipped: true, reason: "Task has no due_date or due_time" });
  }
  if (task.google_calendar_event_id) {
    return json({
      skipped: true,
      reason: "Task already has a calendar event",
      event_id: task.google_calendar_event_id,
    });
  }

  const userId = await resolveCalendarUser(
    supabase,
    task.campaigner_id,
    task.tenant_id,
  );
  if (!userId) {
    return json(
      { error: "Could not resolve a user to sync calendar for" },
      422,
    );
  }
  const { data: tokenData, error: tokenErr } = await supabase
    .from("calendar_tokens")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();
  if (tokenErr || !tokenData) {
    return json(
      { error: "Google Calendar not connected for this user", user_id: userId },
      422,
    );
  }

  const accessToken = await liveAccessToken(supabase, userId, tokenData);
  const calRes = await createCalendarEvent(accessToken, taskEvent(task));
  if (!calRes.ok) {
    const errBody = await calRes.json();
    console.error("[create-task-calendar-event] Google API error:", errBody);
    return json(
      {
        error: "Google Calendar API error",
        details: errBody?.error?.message,
      },
      502,
    );
  }

  const calData = await calRes.json();
  await supabase
    .from("tasks")
    .update({ google_calendar_event_id: calData.id })
    .eq("id", taskId);
  console.log(
    `[create-task-calendar-event] Created event ${calData.id} for task ${taskId}`,
  );
  return json({
    success: true,
    event_id: calData.id,
    html_link: calData.htmlLink,
  });
}
