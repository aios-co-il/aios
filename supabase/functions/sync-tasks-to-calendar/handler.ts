/** Syncs the caller's open, timed tasks (their campaigner's) to their Google Calendar. */
import {
  createClient,
  type SupabaseClient,
} from "https://esm.sh/@supabase/supabase-js@2.75.0";
import { serviceClient } from "../_shared/supabase-clients.ts";
import { userAccessToken } from "./calendar-token.ts";
import { type SyncResults, syncTask } from "./sync-task.ts";
import type { SyncTask } from "./task-event.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

/** The caller's open tasks with a due date and time, read through their own client (RLS applies). */
async function campaignerTasks(
  supabaseClient: SupabaseClient,
  userId: string,
): Promise<Array<SyncTask>> {
  const { data: profile } = await supabaseClient
    .from("profiles")
    .select("campaigner_id")
    .eq("id", userId)
    .single();
  if (!profile?.campaigner_id) {
    throw new Error(
      "User is not linked to a campaigner. Please link your profile to a campaigner first.",
    );
  }
  // Get ONLY tasks assigned to the current user's campaigner_id
  const { data: tasks, error: tasksError } = await supabaseClient
    .from("tasks")
    .select(
      "id, title, due_date, due_time, duration_minutes, google_calendar_event_id",
    )
    .eq("campaigner_id", profile.campaigner_id)
    .not("due_date", "is", null)
    .not("due_time", "is", null)
    .neq("status", "done")
    .order("due_date")
    .order("due_time");
  if (tasksError) {
    throw new Error("Failed to fetch tasks: " + tasksError.message);
  }
  return (tasks || []) as Array<SyncTask>;
}

async function syncCallerTasks(req: Request): Promise<Response> {
  const supabaseClient = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_ANON_KEY") ?? "",
    {
      global: {
        headers: { Authorization: req.headers.get("Authorization") as string },
      },
    },
  );
  const {
    data: { user },
    error: userError,
  } = await supabaseClient.auth.getUser();
  if (userError || !user) {
    throw new Error("Unauthorized");
  }

  const accessToken = await userAccessToken(serviceClient(), user.id);
  const tasks = await campaignerTasks(supabaseClient, user.id);
  const results: SyncResults = { synced: 0, updated: 0, failed: 0, errors: [] };
  for (const task of tasks) {
    try {
      await syncTask(supabaseClient, accessToken, task, results);
      // Small delay to avoid rate limiting
      await new Promise((resolve) => setTimeout(resolve, 100));
    } catch (err) {
      results.failed++;
      results.errors.push(
        `${task.title}: ${err instanceof Error ? err.message : "Unknown error"}`,
      );
    }
  }
  return new Response(JSON.stringify({ success: true, ...results }), {
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

export async function handleSync(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }
  try {
    return await syncCallerTasks(req);
  } catch (error) {
    console.error("Error:", error);
    const errorMessage =
      error instanceof Error ? error.message : "Unknown error";
    return new Response(JSON.stringify({ error: errorMessage }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
}
