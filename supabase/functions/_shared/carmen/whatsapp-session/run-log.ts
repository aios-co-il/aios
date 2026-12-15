import type { DbClient } from "../../supabase-clients.ts";

type CarmenRunLogPayload = {
  source: "carmen_session";
  mode: "continue" | "started";
  chat_id: string;
  phone: string;
  sender_name: string | null | undefined;
  message: string;
  is_group: boolean;
};

// Log a Carmen turn to automation_logs so it surfaces in the per-automation
// "היסטוריית ריצות" panel. Best-effort; failures are swallowed.
export async function logCarmenAutomationRun(
  supabase: DbClient,
  automationId: string | null | undefined,
  success: boolean,
  payload: CarmenRunLogPayload,
  responseText?: string | null,
  errorMessage?: string | null,
  startedAt?: number,
): Promise<void> {
  if (!automationId) {
    return;
  }
  try {
    await supabase.from("automation_logs").insert({
      automation_id: automationId,
      success,
      payload,
      response: responseText ? { message: responseText } : null,
      error_message: errorMessage || null,
      execution_time_ms: startedAt ? Math.max(0, Date.now() - startedAt) : null,
    });
  } catch (err) {
    console.error("[carmen] logCarmenAutomationRun failed", String(err));
  }
}
