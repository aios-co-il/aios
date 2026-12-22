// The worker's request handler: one task (body.task_id) or the cron sweep,
// then the release of notifications held over Shabbat.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import { corsHeaders, json } from "../_shared/http/cors-json.ts";
import { shabbatHeldResponse } from "../_shared/shabbat/held-response.ts";
import { dueTasks } from "./due-tasks.ts";
import { postTriggerAutomation } from "./post-trigger-automation.ts";
import { processTask } from "./process-task.ts";
import { releaseHeldTaskNotifications } from "./release-held.ts";
import type { TaskRow } from "./task-row.ts";
import { fetchTask } from "./task-scope.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

/** Sends every due task notification; 207 when some tasks failed. */
export async function handleTaskNotifications(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return json({ error: "Method not allowed" }, 405);
  }

  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
  const results: Array<unknown> = [];
  const errors: Array<{ task_id: string; error: string }> = [];

  try {
    const body = await req.json().catch(() => ({}));
    // Task markers stay NULL while held, so the run after Shabbat sends each once.
    const shabbatHold = shabbatHeldResponse(corsHeaders);
    if (shabbatHold) {
      return shabbatHold;
    }
    let tasks: Array<TaskRow> = [];

    if (body?.task_id) {
      const task = await fetchTask(supabase, String(body.task_id));
      if (task) {
        tasks = [task];
      }
    } else {
      tasks = await dueTasks(supabase);
    }

    for (const task of tasks) {
      try {
        results.push(...(await processTask(supabase, task)));
      } catch (error) {
        errors.push({
          task_id: task.id,
          error: error instanceof Error ? error.message : String(error),
        });
      }
    }

    if (!body?.task_id) {
      results.push(
        ...(await releaseHeldTaskNotifications(
          supabase,
          postTriggerAutomation,
        )),
      );
    }

    console.log("[task-notification-worker]", {
      tasks: tasks.length,
      results: results.length,
      errors,
    });
    return json(
      {
        ok: errors.length === 0,
        processed: tasks.length,
        results,
        errors,
      },
      errors.length ? 207 : 200,
    );
  } catch (error) {
    console.error("[task-notification-worker] fatal error", error);
    return json(
      {
        ok: false,
        error: error instanceof Error ? error.message : String(error),
      },
      500,
    );
  }
}
