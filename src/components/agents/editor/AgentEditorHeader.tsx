import type { Tables } from "@/integrations/supabase/types";
import { useCarmenIdentity } from "@/hooks/useCarmenIdentity";
import { readAgentIdentity } from "../../../../supabase/functions/_shared/carmen/agent-identity.ts";
import { CarmenPortrait } from "@/components/carmen-profile/CarmenPortrait";
import { Badge } from "@/components/ui/badge";
import { Crown, Bot } from "lucide-react";
import { BrainSelector } from "../BrainSelector";
import { useUpdateAgentEngine } from "./useUpdateAgentEngine";

/** The agent's portrait, name, status and talent, and its brain picker. */
export function AgentEditorHeader({
  agent,
  carmen,
  onManageKeys,
}: {
  agent: Tables<"ai_agents">;
  carmen: boolean;
  onManageKeys?: () => void;
}) {
  const visualIdentity = readAgentIdentity(agent.metadata);
  const identity = useCarmenIdentity();
  const updateEngine = useUpdateAgentEngine(agent.id);

  return (
    <div className="p-3 md:p-4 border-b flex items-center gap-2 md:gap-3 flex-wrap">
      {carmen ? (
        <CarmenPortrait
          image={
            visualIdentity.avatarUrl ||
            (visualIdentity.avatarPath ? identity.image : undefined)
          }
          custom={!!(visualIdentity.avatarUrl || visualIdentity.avatarPath)}
          name={visualIdentity.displayName || agent.name}
        />
      ) : (
        <div className="h-10 w-10 md:h-12 md:w-12 rounded-full bg-muted flex items-center justify-center">
          <Bot className="h-5 w-5 md:h-6 md:w-6" />
        </div>
      )}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <h2 className="font-bold text-base md:text-lg truncate">
            {visualIdentity.displayName || agent.name}
          </h2>
          {carmen && <Crown className="h-4 w-4 text-amber-500" />}
          {agent.active ? (
            <Badge className="bg-green-500/15 text-green-700 dark:text-green-300">
              ● פעיל
            </Badge>
          ) : (
            <Badge variant="secondary">כבוי</Badge>
          )}
        </div>
        {agent.talent && (
          <p className="text-xs md:text-sm text-muted-foreground truncate">
            {agent.talent}
          </p>
        )}
      </div>
      <div className="w-full md:w-72">
        <BrainSelector
          value={agent.engine}
          onChange={(v) => updateEngine.mutate(v)}
          onManageKeys={onManageKeys}
        />
      </div>
    </div>
  );
}
