import { Bot, ChevronLeft } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { Tables } from "@/integrations/supabase/types";

/** One row per sub-agent: name, talent, and engine or "off". */
export function SubAgentList({
  agents,
  onNavigate,
}: {
  agents: Array<Tables<"ai_agents">>;
  onNavigate: (path: string) => void;
}) {
  return (
    <ul className="space-y-1.5">
      {agents.map((a) => (
        <li key={a.id}>
          <button
            type="button"
            onClick={() => onNavigate(`settings/agents/${a.id}`)}
            className="flex w-full items-center gap-3 rounded-lg border p-3 text-right hover:bg-muted"
          >
            <Bot className="h-4 w-4 shrink-0 text-muted-foreground" />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium">{a.name}</span>
              {a.talent && (
                <span className="block truncate text-xs text-muted-foreground">
                  {a.talent}
                </span>
              )}
            </span>
            {a.active === false ? (
              <Badge variant="secondary">כבוי</Badge>
            ) : (
              <Badge variant="outline">{a.engine}</Badge>
            )}
            <ChevronLeft className="h-4 w-4 text-muted-foreground" />
          </button>
        </li>
      ))}
    </ul>
  );
}
