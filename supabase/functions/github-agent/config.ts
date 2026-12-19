import type { Database } from "../_shared/database.types.ts";
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";

// CORS headers, upstream API URLs and the request shape of github-agent.

export const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

export const AI_GATEWAY_URL = "https://api.openai.com/v1/chat/completions";
export const GITHUB_API = "https://api.github.com";

export interface AgentRequest {
  action:
    | "analyze_error"
    | "fix_code"
    | "check_permissions"
    | "chat_support"
    | "approve_action"
    | "reject_action";
  tenant_id: string;
  // For chat_support
  message?: string;
  user_id?: string;
  conversation_id?: string;
  // For analyze_error / fix_code
  error?: string;
  file_path?: string;
  stack_trace?: string;
  // For approve/reject
  approval_id?: string;
}

/** The generated database contract on this handler's existing SDK version. */
export type GithubClient = SupabaseClient<Database>;
