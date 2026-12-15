import { invokeErrorMessage } from "./copyErrors";
import { supabase } from "@/integrations/supabase/client";

export interface AgentReply {
  output?: unknown;
  reply?: unknown;
  message?: unknown;
  error?: string;
  conversation_id?: string;
}

/** run-ai-agent request of the copy studio. */
export interface CopyAgentRequest {
  command_text: string;
  tenant_id: string;
  client_id: string | null;
  surface: "internal_chat";
  task_mode: "copywriting";
  task_skills: Array<string>;
  pin_skills_only: boolean;
  system_prompt_addon: string;
  conversation_id?: string;
  conversation_history?: Array<{ role: string; content: string }>;
  user_name: string;
}

/** run-ai-agent body for the copy studio, pinned to the copywriter skin. */
export function copyAgentBody(params: {
  commandText: string;
  tenantId: string;
  clientId: string | null;
  systemAddon: string;
  conversation?: {
    conversation_id: string | undefined;
    conversation_history: Array<{ role: string; content: string }>;
  };
}): CopyAgentRequest {
  return {
    command_text: params.commandText,
    tenant_id: params.tenantId,
    client_id: params.clientId,
    surface: "internal_chat",
    task_mode: "copywriting",
    task_skills: ["copywriter"],
    pin_skills_only: true,
    system_prompt_addon: params.systemAddon,
    ...params.conversation,
    user_name: "מחלקת קופי",
  };
}

/** Carmen's text from a run-ai-agent reply; throws on an error or an empty reply. */
export async function readAgentOutput(
  data: AgentReply | null,
  error: unknown,
  fallback: string,
): Promise<string> {
  if (error) {
    throw new Error(await invokeErrorMessage(error, data, fallback));
  }
  if (data?.error) {
    throw new Error(data.error);
  }
  const output = String(
    data?.output ?? data?.reply ?? data?.message ?? "",
  ).trim();
  if (!output) {
    throw new Error("כרמן החזירה תשובה ריקה");
  }
  return output;
}

/** Calls run-ai-agent and rejects as soon as the controller aborts. */
export function invokeAbortable(
  body: CopyAgentRequest,
  controller: AbortController,
  timedOut: () => boolean,
): Promise<{ data: AgentReply | null; error: unknown }> {
  const invoke = supabase.functions.invoke("run-ai-agent", {
    body,
    signal: controller.signal,
  });
  const aborted = new Promise<never>((_, reject) => {
    /** Rejects with an AbortError named after the stop reason. */
    function fail() {
      reject(
        new DOMException(timedOut() ? "Timed out" : "Aborted", "AbortError"),
      );
    }
    if (controller.signal.aborted) {
      fail();
    } else {
      controller.signal.addEventListener("abort", fail, { once: true });
    }
  });
  return Promise.race([invoke, aborted]);
}
