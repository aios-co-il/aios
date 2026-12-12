import { AgentEditor } from "@/components/agents/AgentEditor";
import { isCarmenAgentRow } from "../../../supabase/functions/_shared/carmen/carmen-agent.ts";
import { useTenantAgents } from "./sub-agents/useSubAgents";
import { SubAgentList } from "./sub-agents/SubAgentList";
import { NewSubAgentForm } from "./sub-agents/NewSubAgentForm";

/** Sub-agents that work under Carmen — list, create, and edit in place. */
export function CarmenSubAgents({
  tenantId,
  agentId,
  onNavigate,
  onManageKeys,
}: {
  tenantId: string | null;
  agentId: string | null;
  onNavigate: (path: string) => void;
  onManageKeys: () => void;
}) {
  const { data: agents = [], isLoading } = useTenantAgents(tenantId);

  if (agentId) {
    const agent = agents.find((a) => a.id === agentId);
    if (isLoading) {
      return <p className="text-sm text-muted-foreground">טוען…</p>;
    }
    if (!agent) {
      return <p className="text-sm text-muted-foreground">הסוכן לא נמצא.</p>;
    }
    return (
      <div className="-mx-4 -mt-4 flex min-h-[70vh] flex-col">
        <AgentEditor
          key={agent.id}
          agent={agent}
          embedded
          onManageKeys={onManageKeys}
        />
      </div>
    );
  }

  const subAgents = agents.filter((agent) => !isCarmenAgentRow(agent));

  return (
    <div className="space-y-3" dir="rtl">
      <p className="text-sm text-muted-foreground">
        הסוכנים שעובדים תחת כרמן. כרמן מאצילה להם משימות; כל אחד עם מוח, כלים
        וידע משלו.
      </p>
      {isLoading && <p className="text-sm text-muted-foreground">טוען…</p>}
      <SubAgentList agents={subAgents} onNavigate={onNavigate} />
      {!isLoading && subAgents.length === 0 && (
        <p className="text-sm text-muted-foreground">אין עדיין סוכני משנה.</p>
      )}
      <NewSubAgentForm tenantId={tenantId} onNavigate={onNavigate} />
    </div>
  );
}
