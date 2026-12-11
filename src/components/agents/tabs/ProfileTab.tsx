import { AgentVisualIdentity } from "../AgentVisualIdentity";
import { PersonaSwitcher } from "@/components/carmen/personas/PersonaSwitcher";
import type { Tables } from "@/integrations/supabase/types";
import { useState, useEffect } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCurrentTenant } from "@/hooks/useCurrentTenant";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Save } from "lucide-react";
import { toast } from "sonner";
import { CapabilitiesCard } from "./profile/CapabilitiesCard";
import { IdentityCard } from "./profile/IdentityCard";
import { MoodCard } from "./profile/MoodCard";
import { PersonalityCard } from "./profile/PersonalityCard";
import { initialForm } from "./profile/profileForm";
import { RuntimeCard } from "./profile/RuntimeCard";
import { SystemPromptCard } from "./profile/SystemPromptCard";
import { VoiceCard } from "./profile/VoiceCard";
import { cn } from "@/lib/utils";

function isCarmen(name: string) {
  const n = (name || "").toLowerCase();
  return n.includes("carmen") || name?.includes("כרמן");
}

export function ProfileTab({
  agent,
  onManageKeys,
}: {
  agent: Tables<"ai_agents">;
  /** Forwarded to BrainSelector — replaces navigation to /llm-settings when provided. */
  onManageKeys?: () => void;
}) {
  const qc = useQueryClient();
  const { tenantId } = useCurrentTenant();
  const carmen = isCarmen(agent.name);

  const [form, setForm] = useState(() => initialForm(agent));
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    setForm(initialForm(agent));
    setDirty(false);
  }, [agent.id]);

  function update(patch: Partial<typeof form>) {
    setForm((p) => ({ ...p, ...patch }));
    setDirty(true);
  }

  const save = useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from("ai_agents")
        .update(form)
        .eq("id", agent.id);
      if (error) {
        throw error;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["ai-agents", tenantId] });
      setDirty(false);
      toast.success("הפרופיל נשמר");
    },
    onError: (e) => toast.error(e.message),
  });

  return (
    <div className="max-w-4xl space-y-4 pb-24">
      {carmen && (
        <PersonaSwitcher
          characterEditor={<AgentVisualIdentity key={agent.id} agent={agent} />}
        />
      )}
      <AgentVisualIdentity key={agent.id} agent={agent} />
      <IdentityCard form={form} update={update} />
      <PersonalityCard form={form} update={update} />
      <MoodCard agent={agent} tenantId={tenantId} />
      <VoiceCard agent={agent} tenantId={tenantId} />
      <SystemPromptCard
        agent={agent}
        form={form}
        update={update}
        carmen={carmen}
      />
      <CapabilitiesCard agent={agent} carmen={carmen} />
      <RuntimeCard
        agent={agent}
        tenantId={tenantId}
        form={form}
        update={update}
        carmen={carmen}
        onManageKeys={onManageKeys}
      />
      <div
        className={cn(
          "fixed bottom-6 left-1/2 -translate-x-1/2 z-30 transition-all",
          dirty
            ? "opacity-100 translate-y-0"
            : "opacity-0 translate-y-4 pointer-events-none",
        )}
      >
        <Card className="px-4 py-3 shadow-lg border-primary/30 flex items-center gap-3">
          <span className="text-sm text-muted-foreground">
            יש שינויים שלא נשמרו
          </span>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              setForm(initialForm(agent));
              setDirty(false);
            }}
          >
            ביטול
          </Button>
          <Button
            size="sm"
            onClick={() => save.mutate()}
            disabled={save.isPending}
          >
            <Save className="h-4 w-4 me-1" />
            {save.isPending ? "שומר..." : "שמור פרופיל"}
          </Button>
        </Card>
      </div>
    </div>
  );
}
