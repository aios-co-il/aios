import type { WaChatScope } from "../wa-notify.ts";
import type { executeTool } from "../tool-execution/execute.ts";
import type { tryFastLane } from "../fast-lane/run.ts";
import type { saveConversationTurn } from "./save-conversation-turn.ts";
import type { corsHeaders } from "../runtime.ts";
import type { CORE_TOOLS } from "./core-tools.ts";
import type { DbClient } from "../../_shared/supabase-clients.ts";

import type { Tables } from "../../_shared/database.types.ts";
import type { Surface } from "../surface.ts";
import type {
  BrainEngine,
  BrainEngineTarget,
} from "../../_shared/carmen/brain-engine/load.ts";
import type { buildCarmenV2SystemPrompt } from "../../_shared/carmen-prompt-v2.ts";
import type { ToolExecutionContext, ToolScope } from "../tool-context.ts";
import type { messagesForProvider } from "../stream-completion.ts";
import type {
  ToolDef,
  buildToolApiEntries,
} from "../../_shared/carmen-token-optimizer.ts";

export type { ToolDef };

export type { WorkshopRole } from "../../_shared/workshop/roles.ts";

export type { WorkshopMode } from "../../_shared/workshop/workshop-mode.ts";

export type { FindingDraftReply } from "../finding-draft/reply.ts";

export type { PulseRefreshRoute } from "../pulse-refresh/routing.ts";

export type { ApprovalPick, PickRow } from "../approvals/types.ts";

export type { ConversationInput } from "../approvals/binding.ts";

export type { LLMTarget } from "../llm/contracts.ts";

/** Request fields already accepted by the legacy run boundary; no new coercion. */
export interface RunBody extends Record<string, unknown> {
  agent_id?: string;
  command_text: string;
  temperature?: number;
  automation_id?: string;
  user_name?: string;
  lead_data?: Record<string, unknown>;
  tenant_id?: string;
  user_id?: string | null;
  task_skills?: Array<string>;
  task_mode?: string;
  conversation_history?: Array<unknown>;
  conversation_id?: string;
  wa_notify?: ToolExecutionContext["waNotify"];
  wa_chat_scope?: WaChatScope | null;
  carmen_automation?: {
    carmen_instructions?: unknown;
  };
  context_metadata?: {
    source?: string;
    [key: string]: unknown;
  };
}

export interface RunInputs {
  bodyJson: RunBody;
  surface: Surface;
  emit?: (obj: unknown) => void;
  brainEngine?: Extract<
    BrainEngine,
    {
      kind: "connections";
    }
  >;
  request: {
    authKind?: string;
    origin?: string | null;
  };
  internalTail?: () => Promise<Array<BrainEngineTarget>>;
}

export type RunAgent = Parameters<
  typeof buildCarmenV2SystemPrompt
>[0]["agent"] &
  Pick<Tables<"ai_agents">, "id" | "tenant_id" | "mood"> & {
    disabled_tools?: Array<string>;
    disabled_skins?: Array<string>;
    disabled_integrations?: Array<string>;
  };

export type EscalationTier = ToolScope["devEscalationTier"];

export type RunMessage = Parameters<typeof messagesForProvider>[0][number] & {
  role?: string;
};

export type ToolApiEntries = ReturnType<typeof buildToolApiEntries>;

export type ExecutedToolResult = Awaited<
  ReturnType<RunDependencies["executeTool"]>
>;

export type McpExecutor = (
  args: Record<string, unknown>,
) => Promise<ExecutedToolResult>;

export type ToolLogEntry = {
  tool: string;
  args: Record<string, unknown>;
  result: ExecutedToolResult;
};

export type RosterRow = {
  id: string;
  full_name: string;
  phone?: string | null;
  email?: string | null;
  role?: Array<string> | null;
};

export type RunDependencies = {
  executeTool: typeof executeTool;
  tryFastLane: typeof tryFastLane;
  saveConversationTurn: typeof saveConversationTurn;
  corsHeaders: typeof corsHeaders;
  CORE_TOOLS: typeof CORE_TOOLS;
  supabase: DbClient;
};
