import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";
import { isDaytime } from "../daytime.ts";

const PROVIDER = "agent_task";
const HOUR_MS = 3600_000;

/** A failure at night is still inside this window when the morning comes. */
const FAILED_WINDOW_MS = 24 * HOUR_MS;

/** A task that keeps failing for the same cause is told again after this long, so a weekly one each week. */
const REPEAT_MS = 6 * 24 * HOUR_MS;

/** An empty balance at any of the AI providers, as each one words it. */
const OUT_OF_CREDIT =
  /credit balance|insufficient_quota|insufficient credits|credits are depleted|exceeded your current quota|error:? 402\b/i;

type FailedTask = {
  id: string;
  tenant_id: string;
  title: string;
  result: unknown;
  tenants: { name: string | null } | null;
};

/** The log's alert type for a failure, which also names its cause. */
function failureType(task: FailedTask): "failed_no_credit" | "failed" {
  const text = JSON.stringify(task.result ?? "");
  return OUT_OF_CREDIT.test(text) ? "failed_no_credit" : "failed";
}

/**
 * Tells David in one message which recurring agent tasks failed since
 * yesterday, of every org. A task is told once per cause, so a daily failure
 * does not repeat every day.
 */
export async function alertOnFailedTasks(
  supabase: Pick<SupabaseClient, "from" | "rpc">,
  now: Date = new Date(),
): Promise<void> {
  if (!isDaytime(now)) {
    return;
  }
  const tasks = await untoldFailures(supabase, now);
  if (tasks.length === 0) {
    return;
  }
  const { data: logged, error } = await supabase
    .from("integration_alerts_log")
    .insert(
      tasks.map((task) => ({
        tenant_id: task.tenant_id,
        provider: PROVIDER,
        account_id: task.id,
        alert_type: failureType(task),
        reason: failureLine(task),
      })),
    )
    .select("id");
  if (error) {
    console.error("[probe] failed task log failed", error.message);
    return;
  }
  const { error: notifyError } = await supabase.rpc("claude_notify_david", {
    p_message: `🚨 משימות מתוזמנות שנכשלו:\n${tasks.map(failureLine).join("\n")}`,
  });
  if (notifyError) {
    console.error("[probe] failed task notify failed", notifyError.message);
    // Nothing was queued, so the next run tries again.
    const { error: releaseError } = await supabase
      .from("integration_alerts_log")
      .delete()
      .eq("provider", PROVIDER)
      .in(
        "id",
        (logged ?? []).map((row) => row.id),
      );
    if (releaseError) {
      console.error("[probe] failed task release failed", releaseError.message);
    }
  }
}

/** The failures David was not told about; none when a read fails. */
async function untoldFailures(
  supabase: Pick<SupabaseClient, "from">,
  now: Date,
): Promise<Array<FailedTask>> {
  const { data, error } = await supabase
    .from("agent_tasks")
    .select("id, tenant_id, title, result, tenants(name)")
    .eq("status", "failed")
    .eq("schedule_type", "recurring")
    .eq("enabled", true)
    .gte(
      "completed_at",
      new Date(now.getTime() - FAILED_WINDOW_MS).toISOString(),
    )
    .order("completed_at");
  if (error) {
    console.error("[probe] failed tasks read failed", error.message);
    return [];
  }
  const tasks = (data ?? []) as unknown as Array<FailedTask>;
  if (tasks.length === 0) {
    return [];
  }
  // tenant-scope: one probe watches the tasks of every org; each row is matched to its task by tenant_id below.
  const { data: told, error: logError } = await supabase
    .from("integration_alerts_log")
    .select("tenant_id, account_id, alert_type")
    .eq("provider", PROVIDER)
    .in(
      "account_id",
      tasks.map((task) => task.id),
    )
    .gte("fired_at", new Date(now.getTime() - REPEAT_MS).toISOString());
  if (logError) {
    console.error("[probe] failed task log read failed", logError.message);
    return [];
  }
  const toldKeys = new Set(
    (told ?? []).map(
      (row) => `${row.tenant_id}:${row.account_id}:${row.alert_type}`,
    ),
  );
  return tasks.filter(
    (task) =>
      !toldKeys.has(`${task.tenant_id}:${task.id}:${failureType(task)}`),
  );
}

/** One task's line in the message. */
function failureLine(task: FailedTask): string {
  const cause =
    failureType(task) === "failed_no_credit"
      ? "נגמר הקרדיט של ה-AI"
      : "השגיאה שמורה במשימה";
  return `משימה "${task.title}" בארגון ${task.tenants?.name ?? "ללא שם"}: ${cause}.`;
}
