import { Wrench } from "lucide-react";
import { Card } from "@/components/ui/card";
import { AGENT_TOOLS_CATALOG } from "@/lib/agentToolsCatalog";
import { AccessRow } from "./AccessRow";

/** The tools catalog grouped by its group, in catalog order. */
function groupTools() {
  const g: Record<string, typeof AGENT_TOOLS_CATALOG> = {};
  for (const t of AGENT_TOOLS_CATALOG) {
    (g[t.group] ||= []).push(t);
  }
  return g;
}

/** Every built-in tool, grouped, with a switch each. */
export function AccessToolsCard({
  off,
  onToggle,
}: {
  off: Set<string>;
  onToggle: (name: string) => void;
}) {
  return (
    <Card className="p-4 space-y-3 md:col-span-2">
      <h2 className="font-semibold flex items-center gap-1.5 justify-end">
        <Wrench className="h-4 w-4" />
        כלים
      </h2>
      <div className="grid gap-x-6 md:grid-cols-2">
        {Object.entries(groupTools()).map(([group, tools]) => (
          <div key={group} className="space-y-0.5">
            <p className="text-[11px] font-medium text-muted-foreground text-right pt-2">
              {group}
            </p>
            {tools.map((t) => (
              <AccessRow
                key={t.name}
                on={!off.has(t.name)}
                label={t.label}
                sub={t.name}
                onToggle={() => onToggle(t.name)}
              />
            ))}
          </div>
        ))}
      </div>
    </Card>
  );
}
