import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCurrentTenant } from "@/hooks/useCurrentTenant";
import { useIsMobile } from "@/hooks/use-mobile";
import {
  AgentSidebar,
  type AgentListItem,
} from "@/components/agents/AgentSidebar";
import { AgentEditor } from "@/components/agents/AgentEditor";
import { CreateAgentDialog } from "@/components/agents/create-agent/CreateAgentDialog";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Menu } from "lucide-react";

export default function AgentHub() {
  const { tenantId } = useCurrentTenant();
  const isMobile = useIsMobile();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);

  const { data: agents = [] } = useQuery({
    queryKey: ["ai-agents", tenantId],
    enabled: !!tenantId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("ai_agents")
        .select("*")
        .eq("tenant_id", tenantId!)
        .order("created_at");
      if (error) {
        throw error;
      }
      return data ?? [];
    },
  });

  useEffect(() => {
    if (!selectedId && agents.length > 0) {
      const carmen = agents.find(
        (a) =>
          (a.name || "").toLowerCase().includes("carmen") ||
          a.name?.includes("כרמן"),
      );
      setSelectedId(carmen?.id || agents[0].id);
    }
  }, [agents, selectedId]);

  const selectedAgent = agents.find((a) => a.id === selectedId);

  const list: Array<AgentListItem> = agents.map((a) => ({
    ...a,
    active: a.active ?? true,
  }));

  const handleSelect = (id: string) => {
    setSelectedId(id);
    if (isMobile) {
      setSheetOpen(false);
    }
  };

  const handleCreate = () => {
    setCreateOpen(true);
    if (isMobile) {
      setSheetOpen(false);
    }
  };

  return (
    <div
      className="h-[calc(100vh-4rem)] flex flex-col md:flex-row overflow-hidden"
      dir="rtl"
    >
      {isMobile ? (
        <>
          <div className="flex items-center justify-between gap-2 p-2 border-b bg-card shrink-0">
            <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
              <SheetTrigger asChild>
                <Button variant="outline" size="sm" className="gap-2">
                  <Menu className="h-4 w-4" />
                  סוכנים
                </Button>
              </SheetTrigger>
              <SheetContent side="right" className="p-0 w-72 max-w-[85vw]">
                <AgentSidebar
                  agents={list}
                  selectedId={selectedId}
                  onSelect={handleSelect}
                  onCreate={handleCreate}
                />
              </SheetContent>
            </Sheet>
            <div className="text-sm font-medium truncate">
              {selectedAgent?.name || "בחר סוכן"}
            </div>
          </div>
        </>
      ) : (
        <AgentSidebar
          agents={list}
          selectedId={selectedId}
          onSelect={setSelectedId}
          onCreate={() => setCreateOpen(true)}
        />
      )}

      {selectedAgent ? (
        <AgentEditor key={selectedAgent.id} agent={selectedAgent} />
      ) : (
        <div className="flex-1 flex items-center justify-center text-muted-foreground p-6 text-center">
          בחר סוכן מהרשימה או צור סוכן חדש
        </div>
      )}

      <CreateAgentDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        onCreated={setSelectedId}
      />
    </div>
  );
}
