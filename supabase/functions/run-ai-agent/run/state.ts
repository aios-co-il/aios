import type { MemoryReader } from "../../_shared/carmen/memory-gate.ts";
import type { DbClient } from "../../_shared/supabase-clients.ts";
import type { ProjectRoute } from "../../_shared/project-routes/route.ts";
import type { PersonaSource } from "../../_shared/carmen/persona-runtime.ts";
import type { PersonaSpeaker } from "../../_shared/carmen/persona-speaker.ts";
import type * as types from "./contracts.ts";
import type { ConversationTurn } from "./conversation-history.ts";
import type { McpLoaded } from "../../_shared/mcp-tools.ts";

type MemoryRow = {
  key: string;
  content: string;
  category: string;
};

type CountResult = QueryResult<Array<{ id: string }>>;

type LeadCountResult = QueryResult<Array<{ status: string }>>;

type AgencyRow = {
  id: string;
  name: string;
  tenant_id: string | null;
};

type QueryResult<Row> = {
  data: Row | null;
  count?: number | null;
  error?: unknown;
};

/** Mutable run bindings shared by named stages; stages initialize them in execution order. */
export class RunState {
  declare deviceTurn: import("../device-turn/turn.ts").DeviceTurn;
  declare deviceAction:
    import("../device-turn/turn.ts").DeviceActionReply | null;
  declare pictureRequest: import("../attachments/turn-pictures.ts").TurnPictures;
  declare turnPictures: import("../attachments/turn-pictures.ts").TurnPictures;
  declare pictureTurnAt: { at: number; text: string };
  declare pictureRefusers: Set<string>;
  declare command_text: string;
  declare temperature: types.RunBody["temperature"];
  declare automation_id: types.RunBody["automation_id"];
  declare user_name: types.RunBody["user_name"];
  declare lead_data: types.RunBody["lead_data"];
  declare tenant_id: types.RunBody["tenant_id"];
  declare user_id: types.RunBody["user_id"];
  declare task_mode: types.RunBody["task_mode"];
  declare conversation_history: types.RunBody["conversation_history"];
  declare conversation_id: types.RunBody["conversation_id"];
  declare wa_notify: types.RunBody["wa_notify"];
  declare inWorkshopRequest: boolean;
  declare task_skills: types.RunBody["task_skills"];
  declare modelOverride: string | null;
  declare pinSkillsOnly: boolean;
  declare automationRun: boolean;
  declare mayDecideApprovals: boolean;
  declare supabase: DbClient;
  declare turnId: `${string}-${string}-${string}-${string}-${string}`;
  declare workshopNote: string | null;
  declare workshopRoleForRun: types.WorkshopRole | null;
  declare workshopMode: types.WorkshopMode | undefined;
  declare agent: types.RunAgent;
  declare agent_id: string | undefined;
  declare isCarmenAgent: boolean;
  declare tokenOptimize: boolean;
  declare resolvedTenantId: string;
  declare resolvedUserId: string;
  declare callerCampaignerId: string | null;
  declare callerName: string | null;
  declare callerPhone: string | null;
  declare callerRole: string | null;
  declare callerUserId: string | null;
  /** The member a shared campaigner row matched the caller phone to (tenant-staff.ts). */
  declare callerStaffUserId: string | null;
  declare personaSource: PersonaSource | null;
  declare callerPersona: PersonaSpeaker | null;
  declare callerManagedAgencyIds: Array<string>;
  declare isManagerRoleCaller: boolean;
  declare isTeamManagerCaller: boolean;
  declare humanRequesterUserId: string | null;
  declare findingDraftReply: types.FindingDraftReply;
  declare devEscalationTier: types.EscalationTier;
  declare canEscalateDevFixes: boolean;
  declare serverConversationId: string | null;
  declare turnStartedAt: string;
  declare appChatTurn: boolean;
  /** The caller's own Claude projects, when this turn may reach them (project-routes/). */
  declare projectRoutes: Array<ProjectRoute>;
  /** The fast lane's answer while it runs beside the setup; null when the turn did not try it. */
  declare fastLaneReply: Promise<Response | null> | null;
  /** The kind of request the fast lane kept from the owner's Claude, for Carmen's own brain. */
  declare keptTurn: import("../fast-lane/kept-kinds.ts").KeptKind | undefined;
  declare phoneSteps: import("../phone-turn/request.ts").DoneSteps;
  declare serverConversationHistory: Array<ConversationTurn>;
  /** The loaded chat before the model's trim: the answer is saved over it. */
  declare storedConversationHistory?: Array<ConversationTurn>;
  declare instructionCaptured: string | null;
  declare agenciesRes: QueryResult<Array<AgencyRow>>;
  declare statsRes: [LeadCountResult, CountResult, CountResult];
  declare memoryRes: QueryResult<Array<MemoryRow>>;
  declare teamRosterRes: QueryResult<Array<types.RosterRow>>;
  declare tenantName: string;
  declare sharedAgencies: Array<types.SharedAgency>;
  declare memoryTenantIds: Array<string>;
  /** What the caller may be told from memory (open-run-memory.ts). */
  declare memoryReader: Promise<MemoryReader>;
  declare relevantLongTermMemory: Array<{
    label: string;
    text: string;
  }>;
  declare ownAgencyList: string;
  declare sharedAgencyList: string;
  declare leadsData: LeadCountResult;
  declare clientsData: CountResult;
  declare tasksData: CountResult;
  declare leadsByStatus: Record<string, number>;
  declare tenantContext: string;
  declare systemPrompt: string;
  declare filteredTools: Array<types.ToolDef>;
  declare toolPoolBeforeRouting: Array<types.ToolDef>;
  declare skinDisabledTools: ReadonlyArray<string>;
  declare inWorkshop: boolean;
  declare workshopToolAllowed: (name: string) => boolean;
  declare cmd: string;
  declare isStoredPulseRequest: boolean;
  declare pulseRefreshRoute: types.PulseRefreshRoute;
  declare userAskedBackground: boolean;
  declare userAskedManus: boolean;
  declare userAskedGithubAgent: boolean;
  declare promotedToolNames: Set<string>;
  declare exposedMcpTools: Array<types.ToolDef>;
  declare toolsForAPI: types.ToolApiEntries;
  declare rebuildToolsForApi: () => void;
  declare expandAgentTools: (extra: Array<types.ToolDef>) => void;
  declare mcpExecutors: Map<string, types.McpExecutor>;
  /** The org's MCP tool lists, started once the agent is known (load-run-agent.ts). */
  declare mcpPrefetch: Promise<McpLoaded> | undefined;
  declare model: string;
  declare maxRounds: number;
  declare safeTemp: number | undefined;
  declare skillTenantId: string | null;
  declare disabledSkins: Array<string>;
  declare matchedSkills: Array<string>;
  declare devTaskOfferAnswered: boolean;
  declare approvalConversation: types.ConversationInput;
  declare userSaidApprove: boolean;
  declare approvalPick: types.ApprovalPick | null;
  declare pendingForConfirm: types.PickRow | null;
  declare messages: Array<types.RunMessage>;
  declare finalOutput: string;
  declare toolLog: Array<types.ToolLogEntry>;
  declare startTime: number;
  declare llm: types.LLMTarget;
  declare usageTokensIn: number;
  declare usageTokensOut: number;
  constructor(
    public input: types.RunInputs,
    public dependencies: types.RunDependencies,
  ) {}
}
