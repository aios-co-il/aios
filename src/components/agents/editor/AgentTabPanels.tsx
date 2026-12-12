import type { Tables } from "@/integrations/supabase/types";
import { TabsContent } from "@/components/ui/tabs";
import { ProfileTab } from "../tabs/ProfileTab";
import { GoalsTab } from "../tabs/GoalsTab";
import { ToolsTab } from "../tabs/ToolsTab";
import { KnowledgeTab } from "../tabs/KnowledgeTab";
import { MemoryTab } from "../tabs/MemoryTab";
import { TasksTab } from "../tabs/TasksTab";
import { CostTab } from "../tabs/CostTab";
import { ApprovalsTab } from "../tabs/ApprovalsTab";
import { UserProfilesTab } from "../tabs/UserProfilesTab";
import { ToolRegistryTab } from "../tabs/ToolRegistryTab";
import { RunsTab } from "../tabs/RunsTab";
import { SupervisorTab } from "../tabs/SupervisorTab";
import { McpConnectionsTab } from "../tabs/McpConnectionsTab";
import { EvalsTab } from "../tabs/EvalsTab";
import { AgentAccessTab } from "../tabs/AgentAccessTab";
import { CarmenConversationAccessTab } from "../tabs/CarmenConversationAccessTab";
import { AgentLearningTab } from "../tabs/AgentLearningTab";
import SkinsManager from "@/pages/SkinsManager";

/** One panel per settings tab; only the selected one shows. */
export function AgentTabPanels({
  agent,
  carmen,
  embedded,
  onManageKeys,
}: {
  agent: Tables<"ai_agents">;
  carmen: boolean;
  embedded: boolean;
  onManageKeys?: () => void;
}) {
  return (
    <>
      <TabsContent value="profile" className="mt-0">
        <ProfileTab agent={agent} onManageKeys={onManageKeys} />
      </TabsContent>
      <TabsContent value="goals" className="mt-0">
        <GoalsTab agentId={agent.id} />
      </TabsContent>
      <TabsContent value="tasks" className="mt-0">
        <TasksTab agent={agent} hideFullViewLink={embedded} />
      </TabsContent>
      <TabsContent value="tools" className="mt-0">
        <ToolsTab agent={agent} />
      </TabsContent>
      <TabsContent value="registry" className="mt-0">
        <ToolRegistryTab />
      </TabsContent>
      <TabsContent value="mcp" className="mt-0">
        <McpConnectionsTab agent={agent} />
      </TabsContent>
      <TabsContent value="supervisor" className="mt-0">
        <SupervisorTab agent={agent} />
      </TabsContent>
      <TabsContent value="runs" className="mt-0">
        <RunsTab agent={agent} />
      </TabsContent>
      <TabsContent value="evals" className="mt-0">
        <EvalsTab agent={agent} />
      </TabsContent>
      <TabsContent value="knowledge" className="mt-0">
        <KnowledgeTab agentId={agent.id} />
      </TabsContent>
      <TabsContent value="memory" className="mt-0">
        <MemoryTab agent={agent} />
      </TabsContent>
      <TabsContent value="approvals" className="mt-0">
        <ApprovalsTab agent={agent} />
      </TabsContent>
      <TabsContent value="user-profiles" className="mt-0">
        <UserProfilesTab agent={agent} />
      </TabsContent>
      <TabsContent value="cost" className="mt-0">
        <CostTab agent={agent} />
      </TabsContent>
      {/* Identity & growth — available for every agent */}
      <TabsContent value="skins" className="mt-0">
        <SkinsManager embedded={embedded} />
      </TabsContent>
      <TabsContent value="access" className="mt-0">
        <AgentAccessTab agent={agent} />
      </TabsContent>
      {carmen && (
        <TabsContent value="conversation-access" className="mt-0">
          <CarmenConversationAccessTab agent={agent} />
        </TabsContent>
      )}
      <TabsContent value="learning" className="mt-0">
        <AgentLearningTab agent={agent} />
      </TabsContent>
    </>
  );
}
