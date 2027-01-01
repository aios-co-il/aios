import type { ToolExecutionContext } from "../tool-context.ts";

type TaskContext = Pick<
  ToolExecutionContext,
  | "supabase"
  | "tenantId"
  | "actorUserId"
  | "callerCampaignerId"
  | "isManagerRole"
>;

type RingTask = { id: string; title: string; hasTime: boolean };

const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const MAX_MATCHES = 6;

/**
 * The open task a ring is for, by id or by words of its title. A member finds the tasks they
 * opened or that are assigned to them; an org manager finds every task of the org.
 */
export async function findRingTask(
  task: string,
  context: TaskContext,
): Promise<RingTask | { error: string }> {
  const { supabase, tenantId, actorUserId, callerCampaignerId } = context;
  let query = supabase
    .from("tasks")
    .select("id, title, due_date, due_time, self_reminder_at")
    .eq("tenant_id", tenantId)
    .neq("status", "done")
    .order("due_date", { ascending: true, nullsFirst: false })
    .limit(MAX_MATCHES);
  query = UUID.test(task)
    ? query.eq("id", task)
    : query.ilike("title", `%${task.replace(/[\\%_]/g, "\\$&")}%`);
  if (!context.isManagerRole) {
    query = query.or(
      [
        `created_by.eq.${actorUserId}`,
        ...(callerCampaignerId
          ? [`campaigner_id.eq.${callerCampaignerId}`]
          : []),
      ].join(","),
    );
  }
  const { data, error } = await query;
  if (error) {
    throw error;
  }
  const exact = data.filter((row) => row.title.trim() === task.trim());
  const [found, another] = exact.length === 1 ? exact : data;
  if (!found) {
    return {
      error:
        "הצלצול לא נשמר: לא נמצאה משימה פתוחה כזאת של המשתמש. חפשי אותה עם search_tasks, או שאלי לאיזו משימה הכוונה.",
    };
  }
  if (another) {
    const titles = data.map((row) => `"${row.title}" (${row.id})`).join(", ");
    return {
      error: `הצלצול לא נשמר: יש כמה משימות מתאימות: ${titles}. שאלי לאיזו הכוונה וקראי שוב עם ה-id שלה.`,
    };
  }
  return {
    id: found.id,
    title: found.title,
    hasTime: Boolean(
      found.self_reminder_at || (found.due_date && found.due_time),
    ),
  };
}
