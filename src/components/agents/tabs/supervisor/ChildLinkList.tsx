import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Trash2 } from "lucide-react";
import { useSupervisorLinkActions } from "./useSupervisorLinks";

interface ChildLink {
  id: string;
  enabled: boolean;
  priority: number;
  routing_hint: string | null;
  child: { name: string } | null;
}

/** The supervisor's children, each with an on/off switch and remove. */
export function ChildLinkList({
  agentId,
  links,
}: {
  agentId: string;
  links: Array<ChildLink> | undefined;
}) {
  const { toggle, remove } = useSupervisorLinkActions(agentId);

  return (
    <div className="space-y-2">
      {(links ?? []).map((l) => (
        <Card key={l.id} className="p-3 flex items-center gap-3">
          <Switch
            checked={l.enabled}
            onCheckedChange={(v) => toggle.mutate({ id: l.id, enabled: v })}
          />
          <div className="flex-1 min-w-0">
            <div className="font-medium truncate">{l.child?.name}</div>
            {l.routing_hint && (
              <div className="text-xs text-muted-foreground truncate">
                💡 {l.routing_hint}
              </div>
            )}
          </div>
          <Badge variant="outline">priority {l.priority}</Badge>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => remove.mutate(l.id)}
          >
            <Trash2 className="h-4 w-4 text-destructive" />
          </Button>
        </Card>
      ))}
      {!links?.length && (
        <p className="text-sm text-muted-foreground text-center py-6">
          אין סוכנים-בנים. הוסף אחד למעלה.
        </p>
      )}
    </div>
  );
}
