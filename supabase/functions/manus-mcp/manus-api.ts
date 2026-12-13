import {
  MANUS_API_BASE,
  MANUS_PROJECT_ID,
  SUPABASE_SERVICE_ROLE_KEY,
  SUPABASE_URL,
} from "./config.ts";
import { sbClient } from "./auth.ts";

// Get Manus API key from tenant_integrations (or global fallback secret)
export async function getManusApiKey(tenantId: string | null): Promise<string> {
  const globalKey = Deno.env.get("MANUS_API_KEY") || "";
  if (!tenantId || !SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    if (!globalKey) {
      throw new Error("Manus API key לא מוגדר — הגדר אותו בהגדרות אינטגרציות");
    }
    return globalKey;
  }
  try {
    const sb = sbClient()!;
    const { data } = await sb
      .from("tenant_integrations")
      .select("settings")
      .eq("tenant_id", tenantId)
      .eq("integration_type", "manus")
      .eq("is_active", true)
      .limit(1)
      .maybeSingle();
    const key = (data?.settings as any)?.api_key;
    if (typeof key === "string" && key.length > 0) {
      return key;
    }
  } catch {
    /* fall through */
  }
  if (globalKey) {
    return globalKey;
  }
  throw new Error("Manus API key לא מוגדר — הגדר אותו בהגדרות אינטגרציות");
}

// Create a new Manus task (API v2) inside the AfterLead project.
export async function createManusTask(
  apiKey: string,
  prompt: string,
  agentProfile = "manus-1.6",
  title?: string,
): Promise<{ taskId: string; taskUrl: string; shareUrl: string }> {
  const body: Record<string, any> = {
    message: { text: prompt },
    project_id: MANUS_PROJECT_ID,
    agent_profile: agentProfile,
    share_visibility: "team",
  };
  if (title) {
    body.title = title.slice(0, 200);
  }
  const res = await fetch(`${MANUS_API_BASE}/v2/task.create`, {
    method: "POST",
    headers: {
      "x-manus-api-key": apiKey,
      "Content-Type": "application/json",
      accept: "application/json",
    },
    body: JSON.stringify(body),
  });
  const raw = await res.text();
  if (!res.ok) {
    let detail = raw.slice(0, 500);
    try {
      detail =
        JSON.parse(raw)?.error?.message || JSON.parse(raw)?.error || detail;
    } catch {
      /* keep raw */
    }
    throw new Error(`Manus API error [${res.status}]: ${detail}`);
  }
  let data: any = {};
  try {
    data = JSON.parse(raw);
  } catch {
    /* ignore */
  }
  const taskId = data?.data?.task_id || data?.task_id || data?.id || "—";
  const taskUrl =
    data?.data?.task_url || data?.task_url || `https://manus.im/t/${taskId}`;
  const shareUrl = data?.data?.share_url || data?.share_url || taskUrl;
  return { taskId, taskUrl, shareUrl };
}

// Send a follow-up message to an existing Manus task (session continuity).
export async function sendManusMessage(
  apiKey: string,
  taskId: string,
  prompt: string,
  agentProfile = "manus-1.6",
): Promise<{ taskId: string; taskUrl: string; shareUrl: string }> {
  const res = await fetch(`${MANUS_API_BASE}/v2/task.sendMessage`, {
    method: "POST",
    headers: {
      "x-manus-api-key": apiKey,
      "Content-Type": "application/json",
      accept: "application/json",
    },
    body: JSON.stringify({
      task_id: taskId,
      message: { text: prompt },
      agent_profile: agentProfile,
    }),
  });
  const raw = await res.text();
  if (!res.ok) {
    // If the task no longer exists or is stopped, fall back to creating a new one.
    console.warn(
      `[manus-mcp] sendMessage failed for task ${taskId} [${res.status}] — will create new task`,
    );
    return { taskId: "", taskUrl: "", shareUrl: "" }; // signal caller to retry with create
  }
  let data: any = {};
  try {
    data = JSON.parse(raw);
  } catch {
    /* ignore */
  }
  const taskUrl = data?.data?.task_url || `https://manus.im/t/${taskId}`;
  const shareUrl = data?.data?.share_url || taskUrl;
  return { taskId, taskUrl, shareUrl };
}
