const WORKSPACE_API_BASE = "https://api.chatgpt.com/v1";

/** Normalize secret value from Supabase (trim, strip wrapping quotes). */
export function normalizeWorkspaceTriggerId(triggerId: string): string {
  return String(triggerId || "")
    .trim()
    .replace(/^["']|["']$/g, "");
}

/** Trigger id from the Triggers tab: current ids are UUIDs; legacy ids use `agtch_…`, not About-tab `agt_…`. */
export function validateWorkspaceTriggerId(triggerId: string): string | null {
  const id = normalizeWorkspaceTriggerId(triggerId);
  if (!id) {
    return "חסר Trigger ID.";
  }
  if (id.startsWith("agt_") && !id.startsWith("agtch_")) {
    return "שמת Agent ID (agt_…) במקום Trigger ID. בבuilder של הסוכן: Add channel → API, שמור ו-Publish, והעתק agtch_… ל-CHATGPT_WORK_AGENT_TRIGGER_ID.";
  }
  const legacyTriggerId = /^agtch_[a-z0-9]+$/i.test(id);
  const uuidTriggerId = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(
    id,
  );
  if (!legacyTriggerId && !uuidTriggerId) {
    return "Trigger ID חייב להיות UUID מלשונית Triggers, או מזהה legacy שמתחיל ב-agtch_.";
  }
  return null;
}

export function assertWorkspaceAccessToken(accessToken: string): string | null {
  const token = String(accessToken || "").trim();
  if (!token) {
    return "חסר Workspace Agent access token (CHATGPT_WORK_AGENT_TOKEN).";
  }
  if (token.startsWith("sk-")) {
    return "זה נראה כמו OpenAI Platform key (sk-…). צריך ChatGPT Workspace Agent access token מ-Admin → Access tokens (scope Workspace Agents).";
  }
  return null;
}

export function workspaceAgentTriggerUrl(triggerId: string): string {
  const id = normalizeWorkspaceTriggerId(triggerId);
  return `${WORKSPACE_API_BASE}/workspace_agents/${encodeURIComponent(id)}/trigger`;
}
