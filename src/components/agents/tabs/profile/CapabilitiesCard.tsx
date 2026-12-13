import type { LucideIcon } from "lucide-react";
import type { Tables } from "@/integrations/supabase/types";
import { Card } from "@/components/ui/card";
import { useAgentGoals } from "@/hooks/useAgentGoals";
import { useAgentKnowledge } from "@/hooks/useAgentKnowledge";
import {
  useAgentMemoryTree,
  useCarmenMemoryTree,
} from "@/hooks/useAgentMemory";
import { Wrench, Target, BookOpen, Brain, Crown } from "lucide-react";
import { SectionHeader } from "./ProfileParts";

// =========================================================================
// Capabilities card (read-only summary)
// =========================================================================
export function CapabilitiesCard({
  agent,
  carmen,
}: {
  agent: Tables<"ai_agents">;
  carmen: boolean;
}) {
  const goals = useAgentGoals(agent.id);
  const knowledge = useAgentKnowledge(agent.id);
  const carmenTree = useCarmenMemoryTree();
  const agentTree = useAgentMemoryTree(carmen ? null : agent.id);

  const toolsCount = Array.isArray(agent.allowed_tools)
    ? agent.allowed_tools.length
    : 0;
  const activeGoals = (goals.data ?? []).filter(
    (g) => g.status === "active",
  ).length;
  const folderCount = (knowledge.folders.data ?? []).length;
  const knowledgeItems = (knowledge.items.data ?? []).length;
  const memoryCount = carmen
    ? (carmenTree.data?.tree ?? []).reduce((s, n) => s + n.count, 0) +
      (carmenTree.data?.episodesCount ?? 0)
    : (agentTree.data ?? []).reduce((s, n) => s + n.count, 0);

  return (
    <Card className="p-5">
      <SectionHeader
        icon={carmen ? Crown : Wrench}
        title="סיכום יכולות"
        subtitle="מבט מהיר על המטרות, הכלים, הידע והזיכרון של הסוכן"
      />
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatTile
          icon={Target}
          label="מטרות פעילות"
          value={activeGoals}
          hint={`מתוך ${goals.data?.length ?? 0}`}
        />
        <StatTile icon={Wrench} label="כלים פעילים" value={toolsCount} />
        <StatTile
          icon={BookOpen}
          label="ידע"
          value={knowledgeItems}
          hint={`${folderCount} תיקיות`}
        />
        <StatTile icon={Brain} label="פריטי זיכרון" value={memoryCount} />
      </div>
      {carmen && (
        <p className="text-xs text-muted-foreground mt-3 flex items-center gap-1.5">
          <Crown className="h-3 w-3 text-amber-500" />
          הזיכרון של כרמן מנוהל בנפרד דרך carmen_memory_pointers ו-episodes.
        </p>
      )}
    </Card>
  );
}

function StatTile({
  icon: Icon,
  label,
  value,
  hint,
}: {
  icon: LucideIcon;
  label: string;
  value: number;
  hint?: string;
}) {
  return (
    <div className="border rounded-lg p-3 bg-muted/30">
      <div className="flex items-center gap-2 mb-1">
        <Icon className="h-3.5 w-3.5 text-muted-foreground" />
        <span className="text-xs text-muted-foreground">{label}</span>
      </div>
      <p className="text-2xl font-bold leading-none">
        {value.toLocaleString()}
      </p>
      {hint && <p className="text-[10px] text-muted-foreground mt-1">{hint}</p>}
    </div>
  );
}
