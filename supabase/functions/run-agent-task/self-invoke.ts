import { SUPABASE_SERVICE_ROLE_KEY, SUPABASE_URL } from "./config.ts";

export async function selfInvoke(taskId: string) {
  try {
    // Use direct HTTP call to self-invoke with a small delay
    await fetch(`${SUPABASE_URL}/functions/v1/run-agent-task`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        // Self-invoke is service-to-service — requireAuth rejects the anon key.
        Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
      },
      body: JSON.stringify({ task_id: taskId }),
    }).catch(() => {
      // Fire and forget - don't wait for response
      console.log(`[run-agent-task] Self-invoke fired for task ${taskId}`);
    });
  } catch (e) {
    console.error("[run-agent-task] Self-invoke failed:", e);
  }
}
