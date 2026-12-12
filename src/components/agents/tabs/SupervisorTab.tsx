import { Crown } from "lucide-react";
import { useCurrentTenant } from "@/hooks/useCurrentTenant";
import { AddChildCard } from "./supervisor/AddChildCard";
import { ChildLinkList } from "./supervisor/ChildLinkList";
import { RunSupervisorCard } from "./supervisor/RunSupervisorCard";
import { useSupervisorLinks } from "./supervisor/useSupervisorLinks";

export function SupervisorTab({
  agent,
}: {
  agent: { id: string; name?: string | null };
}) {
  const { tenantId } = useCurrentTenant();
  const { data: links } = useSupervisorLinks(agent.id);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Crown className="h-5 w-5 text-amber-500" />
        <h3 className="text-lg font-semibold">
          Supervisor — סוכנים שכפופים ל-{agent.name}
        </h3>
      </div>
      <p className="text-sm text-muted-foreground">
        כשתריץ את ה-Supervisor עם מטרה, הוא יבחר באופן אוטומטי איזה סוכן-בן
        מתאים ויאציל לו.
      </p>

      <AddChildCard agentId={agent.id} tenantId={tenantId} />
      <ChildLinkList agentId={agent.id} links={links} />
      <RunSupervisorCard
        agentId={agent.id}
        tenantId={tenantId}
        hasChildren={!!links?.length}
      />
    </div>
  );
}
