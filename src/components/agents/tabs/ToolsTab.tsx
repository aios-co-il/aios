import { useState, useEffect } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { useCurrentTenant } from "@/hooks/useCurrentTenant";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Wrench, Search } from "lucide-react";
import { AGENT_TOOLS_CATALOG as ALL_TOOLS } from "@/lib/agentToolsCatalog";
import { isCarmenAgentRow } from "../../../../supabase/functions/_shared/carmen/carmen-agent.ts";
import { CARMEN_PULSE_TOOL_NAMES } from "../../../../supabase/functions/_shared/carmen/pulse-tools.ts";

/** Render tools tab from its typed view data. */
export function ToolsTab({
  agent,
}: {
  agent: Pick<Tables<"ai_agents">, "id" | "name" | "allowed_tools"> &
    Partial<Pick<Tables<"ai_agents">, "disabled_tools">>;
}) {
  const qc = useQueryClient();
  const { tenantId } = useCurrentTenant();
  const [selected, setSelected] = useState<Set<string>>(
    new Set(agent.allowed_tools || []),
  );
  const [search, setSearch] = useState("");

  useEffect(() => {
    setSelected(new Set(agent.allowed_tools || []));
  }, [agent.id]);

  const save = useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from("ai_agents")
        .update({ allowed_tools: Array.from(selected) })
        .eq("id", agent.id);
      if (error) {
        throw error;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["ai-agents", tenantId] });
      toast.success("הכלים נשמרו");
    },
    onError: (e) => toast.error(e.message),
  });

  const toggle = (name: string) => {
    const next = new Set(selected);
    if (next.has(name)) {
      next.delete(name);
    } else {
      next.add(name);
    }

    setSelected(next);
  };

  const filtered = ALL_TOOLS.filter(
    (t) =>
      !search ||
      t.label.includes(search) ||
      t.name.includes(search.toLowerCase()),
  );
  const groups: Record<string, typeof ALL_TOOLS> = {};
  for (const t of filtered) {
    (groups[t.group] ||= []).push(t);
  }

  const allSelected = selected.size === 0; // empty = all allowed (legacy behavior)
  // run-ai-agent keeps these in Carmen's pool whatever this list says, unless
  // disabled_tools (Carmen Access) turns them off.
  const disabledTools: Array<string> = agent.disabled_tools || [];
  const alwaysOn = new Set(
    isCarmenAgentRow(agent)
      ? CARMEN_PULSE_TOOL_NAMES.filter((name) => !disabledTools.includes(name))
      : [],
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Wrench className="h-5 w-5 text-primary" />
        <h3 className="font-semibold">כלים מאופשרים</h3>
        <Badge variant="outline">
          {allSelected ? "כל הכלים" : `${selected.size} נבחרו`}
        </Badge>
        <div className="flex-1" />
        <Button
          size="sm"
          variant="outline"
          onClick={() => setSelected(new Set())}
        >
          אפשר הכל
        </Button>
        <Button
          size="sm"
          onClick={() => save.mutate()}
          disabled={save.isPending}
        >
          {save.isPending ? "שומר..." : "שמור"}
        </Button>
      </div>

      <div className="relative">
        <Search className="absolute right-3 top-2.5 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="חיפוש כלי..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pr-9"
        />
      </div>

      <div className="space-y-3">
        {Object.entries(groups).map(([group, tools]) => (
          <Card key={group} className="p-3">
            <h4 className="text-sm font-medium mb-2 text-muted-foreground">
              {group}
            </h4>
            <div className="grid grid-cols-2 gap-2">
              {tools.map((t) => (
                <label
                  key={t.name}
                  className="flex items-center gap-2 cursor-pointer text-sm"
                >
                  <Checkbox
                    checked={
                      alwaysOn.has(t.name) ||
                      selected.size === 0 ||
                      selected.has(t.name)
                    }
                    disabled={alwaysOn.has(t.name)}
                    onCheckedChange={() => toggle(t.name)}
                  />
                  <span>{t.label}</span>
                  {alwaysOn.has(t.name) && (
                    <span className="text-xs text-muted-foreground">
                      תמיד פעיל לכרמן
                    </span>
                  )}
                </label>
              ))}
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
