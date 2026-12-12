import type { Tables } from "@/integrations/supabase/types";

export type AutomationLog = Tables<"automation_logs">;

/** What trigger-automation stores for one flow step. */
export interface FlowStepResult {
  action_type: string;
  success?: boolean;
  error?: string;
  response?: {
    output?: string;
    message?: string;
    command_text?: string;
    subscriber_id?: string;
    message_sent?: boolean;
  } | null;
}

/** The parts of a stored run response the panel shows. */
export interface RunResponse {
  flow?: boolean;
  steps?: Array<FlowStepResult>;
  agent_output?: string;
}

export interface RunPayload {
  contact_name?: string;
  company_name?: string;
  phone?: string;
  lead_id?: string;
  test?: boolean;
}
