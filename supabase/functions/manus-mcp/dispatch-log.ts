import { sbClient } from "./auth.ts";
import { SESSION_REUSE_WINDOW_MS } from "./config.ts";

// Find an active (pending/running) task for this tenant created within SESSION_REUSE_WINDOW_MS.
export async function findActiveTask(
  tenantId: string,
): Promise<{ taskId: string; taskUrl: string } | null> {
  const sb = sbClient();
  if (!sb) {
    return null;
  }
  try {
    const cutoff = new Date(Date.now() - SESSION_REUSE_WINDOW_MS).toISOString();
    const { data } = await sb
      .from("manus_tasks")
      .select("task_id, task_url")
      .eq("tenant_id", tenantId)
      .in("status", ["pending", "running"])
      .gte("created_at", cutoff)
      .order("created_at", { ascending: false })
      .limit(1);
    const row = (data || [])[0] as any;
    if (row?.task_id) {
      return {
        taskId: row.task_id,
        taskUrl: row.task_url || `https://manus.im/t/${row.task_id}`,
      };
    }
  } catch (e) {
    console.error(
      "[manus-mcp] findActiveTask failed:",
      (e as any)?.message ?? e,
    );
  }
  return null;
}

// Log the dispatch to manus_tasks table for history + context.
// If it's a continued session (same task_id already exists), update the record instead.
export async function logDispatch(args: {
  tenantId: string;
  agentId: string | null;
  taskId: string;
  prompt: string;
  taskUrl: string;
  shareUrl: string;
  continued?: boolean;
}): Promise<void> {
  const sb = sbClient();
  if (!sb) {
    return;
  }
  try {
    if (args.continued) {
      // Just update updated_at so we know the task is still active
      await sb
        .from("manus_tasks")
        .update({ updated_at: new Date().toISOString() })
        .eq("tenant_id", args.tenantId)
        .eq("task_id", args.taskId);
    } else {
      await sb.from("manus_tasks").insert({
        tenant_id: args.tenantId,
        task_id: args.taskId,
        title: args.prompt.substring(0, 100),
        prompt: args.prompt,
        status: "pending",
        task_url: args.taskUrl,
        share_url: args.shareUrl,
      });
    }
  } catch (e) {
    console.error("[manus-mcp] logDispatch failed:", (e as any)?.message ?? e);
  }
}

// Get recent dispatches for context (avoid duplicating work)
export async function recentDispatchContext(
  tenantId: string | null,
): Promise<string> {
  if (!tenantId) {
    return "";
  }
  const sb = sbClient();
  if (!sb) {
    return "";
  }
  try {
    const { data } = await sb
      .from("manus_tasks")
      .select("created_at, title, status, task_url")
      .eq("tenant_id", tenantId)
      .order("created_at", { ascending: false })
      .limit(5);
    const rows = (data || []) as Array<any>;
    if (!rows.length) {
      return "";
    }
    const lines = rows.map((r) => {
      const when = String(r.created_at || "")
        .slice(0, 16)
        .replace("T", " ");
      const what = String(r.title || "").slice(0, 150);
      const url = r.task_url ? ` — ${r.task_url}` : "";
      return `• [${when} · ${r.status || "pending"}] ${what}${url}`;
    });
    return (
      `\n\n--- RECENT MANUS TASKS (most recent first) ---\n` +
      `Check if this request continues or duplicates earlier work before starting.\n` +
      lines.join("\n")
    );
  } catch (e) {
    console.error(
      "[manus-mcp] recentDispatchContext failed:",
      (e as any)?.message ?? e,
    );
    return "";
  }
}
