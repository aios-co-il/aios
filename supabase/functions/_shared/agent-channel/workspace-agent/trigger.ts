import {
  assertWorkspaceAccessToken,
  normalizeWorkspaceTriggerId,
  validateWorkspaceTriggerId,
  workspaceAgentTriggerUrl,
} from "./trigger-id.ts";

export type WorkspaceTriggerResult =
  | {
      ok: true;
      status: number;
      conversationUrl: string | null;
      runId: string | null;
    }
  | { ok: false; status: number; error: string };

/** POST /v1/workspace_agents/{agtch_…}/trigger — OpenAI Workspace Agents API. */
export async function triggerWorkspaceAgentRun(args: {
  triggerId: string;
  accessToken: string;
  conversationKey: string;
  input: string;
  idempotencyKey: string;
  includeRunStatusBeta?: boolean;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}): Promise<WorkspaceTriggerResult> {
  const triggerId = normalizeWorkspaceTriggerId(args.triggerId);
  const triggerProblem = validateWorkspaceTriggerId(triggerId);
  if (triggerProblem) {
    return { ok: false, status: 0, error: triggerProblem };
  }
  const tokenProblem = assertWorkspaceAccessToken(args.accessToken);
  if (tokenProblem) {
    return { ok: false, status: 0, error: tokenProblem };
  }

  const headers: Record<string, string> = {
    Authorization: `Bearer ${String(args.accessToken).trim()}`,
    "Content-Type": "application/json",
    "Idempotency-Key": args.idempotencyKey,
  };
  if (args.includeRunStatusBeta !== false) {
    headers["OpenAI-Beta"] = "workspace_agent_runs=v1";
  }

  if (!String(args.input || "").trim()) {
    return {
      ok: false,
      status: 0,
      error: "input ריק — לא נשלח trigger ל-ChatGPT.",
    };
  }
  const fetchImpl = args.fetchImpl ?? fetch;
  const timeoutMs = args.timeoutMs ?? 25_000;
  const body = JSON.stringify({
    conversation_key: args.conversationKey,
    input: args.input,
  });

  let resp: Response | null = null;
  let raw = "";
  let lastError = "";
  // Same Idempotency-Key on retry: the API returns the original accepted outcome instead of queueing twice.
  for (let attempt = 0; attempt < 2; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      resp = await fetchImpl(workspaceAgentTriggerUrl(triggerId), {
        method: "POST",
        headers,
        body,
        signal: controller.signal,
      });
      raw = await resp.text();
    } catch (e) {
      resp = null;
      lastError =
        (e as Error)?.name === "AbortError"
          ? `ChatGPT לא ענה תוך ${Math.round(timeoutMs / 1000)} שניות`
          : `שגיאת רשת מול ChatGPT: ${(e as Error)?.message ?? e}`;
    } finally {
      clearTimeout(timer);
    }
    if (resp && resp.status < 500) {
      break;
    }
  }
  if (!resp) {
    return { ok: false, status: 0, error: lastError };
  }
  if (resp.status < 200 || resp.status >= 300) {
    return {
      ok: false,
      status: resp.status,
      error: formatWorkspaceTriggerError(resp.status, raw),
    };
  }

  let data: Record<string, unknown> = {};
  if (raw.trim()) {
    try {
      data = JSON.parse(raw) as Record<string, unknown>;
    } catch {
      /* 202 may be empty in some modes */
    }
  }
  const conversationUrl =
    String(data.conversation_url || data.url || "") || null;
  const runId = String(data.agent_trigger_run_id || data.id || "") || null;
  return { ok: true, status: resp.status, conversationUrl, runId };
}

export function formatWorkspaceTriggerError(
  status: number,
  raw: string,
): string {
  const detail = raw.slice(0, 280);
  if (status === 404 || /not_found|not found/i.test(detail)) {
    return "ChatGPT לא מוצא את ה-trigger (404). בדוק: (1) ה-ID הועתק מלשונית Triggers, (2) הסוכן Published, (3) TRIGGER_ID + TOKEN ב-Supabase נוצרו יחד עבור הסוכן הזה, (4) הטוקן עם scope Workspace Agents.";
  }
  if (status === 401 || status === 403) {
    return "טוקן Workspace Agents לא תקף או בלי הרשאה לסוכן הזה. צור token חדש ב-Admin → Access tokens.";
  }
  if (status === 409) {
    return "הסוכן לא במצב runnable (409). נסה שוב או בדוק שהסוכן Published.";
  }
  return `ChatGPT Workspace trigger ${status}: ${detail}`;
}
