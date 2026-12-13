// ─── Types ───────────────────────────────────────────────────────────────────

export interface AgentConfig {
  name: string;
  personality?: string | null;
  soul?: string | null;
  talent?: string | null;
  system_prompt?: string | null;
  engine?: string | null;
  allowed_tools?: Array<string>;
  active_modes?: Array<string>;
  active_skills?: Array<string>;
  writing_style?: string | null;
  response_length?: string | null;
  max_tool_rounds?: number | null;
  metadata?: Record<string, any> | null;
}

export interface TenantContext {
  tenantName: string;
  tenantId: string;
  ownAgencyList: string;
  sharedAgencyList: string;
  sharedAgenciesCount: number;
  leadsByStatus: Record<string, number>;
  totalLeads: number;
  activeClients: number;
  openTasks: number;
}

export interface CallerContext {
  callerName?: string;
  callerCampaignerId?: string;
  callerRole?: string;
  isManagerRole?: boolean;
  isTeamManager?: boolean;
  managedAgencyIds?: Array<string>;
}

export interface MemoryContext {
  instructionItems: Array<{ key: string; content: string; category: string }>;
  otherItems: Array<{ key: string; content: string; category: string }>;
}

export interface PromptBuildContext {
  agent: AgentConfig;
  tenant: TenantContext;
  caller?: CallerContext;
  memory: MemoryContext;
  leadData?: Record<string, string>;
  taskMode?: string;
  taskSkills?: Array<string>;
  isWhatsApp: boolean;
  currentDate: string;
  currentTime: string;
  todayISO: string;
  tomorrowISO: string;
}
