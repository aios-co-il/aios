import { AgentAccessTab } from "@/components/agents/tabs/AgentAccessTab";
import { AgentLearningTab } from "@/components/agents/tabs/AgentLearningTab";
import { CostTab } from "@/components/agents/tabs/CostTab";
import { EvalsTab } from "@/components/agents/tabs/EvalsTab";
import { GoalsTab } from "@/components/agents/tabs/GoalsTab";
import { KnowledgeTab } from "@/components/agents/tabs/KnowledgeTab";
import { McpConnectionsTab } from "@/components/agents/tabs/McpConnectionsTab";
import { MemoryTab } from "@/components/agents/tabs/MemoryTab";
import { RunsTab } from "@/components/agents/tabs/RunsTab";
import { SupervisorTab } from "@/components/agents/tabs/SupervisorTab";
import { ToolRegistryTab } from "@/components/agents/tabs/ToolRegistryTab";
import { ToolsTab } from "@/components/agents/tabs/ToolsTab";
import { UserProfilesTab } from "@/components/agents/tabs/UserProfilesTab";
import { CarmenSubAgents } from "../CarmenSubAgents";
import { SubTabs } from "./SubTabs";
import type { CarmenAgent } from "./useCarmenAgent";

/** Knowledge, memory, user profiles and self-learning. */
export function KnowledgeSection({ agent }: { agent: CarmenAgent }) {
  return (
    <SubTabs
      items={[
        {
          value: "knowledge",
          label: "ידע",
          node: <KnowledgeTab agentId={agent.id} />,
        },
        {
          value: "memory",
          label: "זיכרון",
          node: <MemoryTab agent={agent} />,
        },
        {
          value: "profiles",
          label: "פרופילי משתמשים",
          node: <UserProfilesTab agent={agent} />,
        },
        {
          value: "learning",
          label: "למידה עצמית",
          node: <AgentLearningTab agent={agent} />,
        },
      ]}
    />
  );
}

/** Tools, the tool registry, MCP connections and access. */
export function ToolsSection({ agent }: { agent: CarmenAgent }) {
  return (
    <SubTabs
      items={[
        {
          value: "tools",
          label: "כלים",
          node: <ToolsTab agent={agent} />,
        },
        {
          value: "registry",
          label: "מאגר כלים",
          node: <ToolRegistryTab />,
        },
        {
          value: "mcp",
          label: "MCP",
          node: <McpConnectionsTab agent={agent} />,
        },
        {
          value: "access",
          label: "גישות",
          node: <AgentAccessTab agent={agent} />,
        },
      ]}
    />
  );
}

/** Sub-agents, the supervisor and agent goals. */
export function AgentsSection({
  agent,
  tenantId,
  onNavigate,
  manageKeys,
}: {
  agent: CarmenAgent;
  tenantId: string | null;
  onNavigate: (path: string) => void;
  manageKeys: () => void;
}) {
  return (
    <SubTabs
      items={[
        {
          value: "agents",
          label: "סוכני משנה",
          node: (
            <CarmenSubAgents
              tenantId={tenantId}
              agentId={null}
              onNavigate={onNavigate}
              onManageKeys={manageKeys}
            />
          ),
        },
        {
          value: "supervisor",
          label: "מפקח",
          node: <SupervisorTab agent={agent} />,
        },
        {
          value: "goals",
          label: "מטרות סוכן",
          node: <GoalsTab agentId={agent.id} />,
        },
      ]}
    />
  );
}

/** Cost, run history and evals. */
export function CostsSection({ agent }: { agent: CarmenAgent }) {
  return (
    <SubTabs
      items={[
        { value: "cost", label: "עלות", node: <CostTab agent={agent} /> },
        {
          value: "runs",
          label: "ריצות",
          node: <RunsTab agent={agent} />,
        },
        {
          value: "evals",
          label: "בדיקות",
          node: <EvalsTab agent={agent} />,
        },
      ]}
    />
  );
}
