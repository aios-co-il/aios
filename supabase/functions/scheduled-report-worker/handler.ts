// scheduled-report-worker: sends the due report schedules (share link by
// WhatsApp and/or email). Called by the cron with the service role key or
// REPORT_WORKER_SECRET.
import { serviceClient } from "../_shared/supabase-clients.ts";
import { claimSchedule, loadDueSchedules } from "./due.ts";
import { runSchedule } from "./run-schedule.ts";
import { workerWhatsAppDeps } from "./whatsapp-channel.ts";

const jsonHeaders = { "Content-Type": "application/json" };

/** Whether the bearer is the service role key or the worker secret. */
function isWorkerCaller(req: Request, serviceRoleKey: string): boolean {
  const workerSecret = Deno.env.get("REPORT_WORKER_SECRET") || "";
  const bearer = req.headers.get("Authorization") || "";
  return (
    (!!serviceRoleKey && bearer === `Bearer ${serviceRoleKey}`) ||
    (!!workerSecret && bearer === `Bearer ${workerSecret}`)
  );
}

/** Runs every due, claimable schedule and answers what happened to each. */
export async function handleReportWorker(req: Request): Promise<Response> {
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  if (!isWorkerCaller(req, serviceRoleKey)) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: jsonHeaders,
    });
  }
  const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
  const admin = serviceClient();
  const whatsappDeps = workerWhatsAppDeps(admin, supabaseUrl, serviceRoleKey);
  const { data: schedules, error } = await loadDueSchedules(admin);
  if (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: jsonHeaders,
    });
  }
  const results: Array<Record<string, unknown>> = [];
  for (const schedule of schedules || []) {
    const targetId =
      schedule.target_type === "table"
        ? schedule.table_id
        : schedule.dashboard_id;
    if (!targetId) {
      // report_schedule_target_matches keeps this from happening.
      console.error("[scheduled-report-worker] no target", schedule.id);
      continue;
    }
    if (!(await claimSchedule(admin, schedule.id))) {
      continue;
    }
    results.push(await runSchedule(admin, whatsappDeps, schedule, targetId));
  }
  return new Response(JSON.stringify({ processed: results.length, results }), {
    status: 200,
    headers: jsonHeaders,
  });
}
