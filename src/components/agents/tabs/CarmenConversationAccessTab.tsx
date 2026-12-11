import { useMemo } from "react";
import { Loader2 } from "lucide-react";
import { useCurrentTenant } from "@/hooks/useCurrentTenant";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AccessHeader } from "./carmen-access/AccessHeader";
import { ClientGroupsCard } from "./carmen-access/ClientGroupsCard";
import { ManusGroupsCard } from "./carmen-access/ManusGroupsCard";
import { PrivatePhonesCard } from "./carmen-access/PrivatePhonesCard";
import { useAccessDraft } from "./carmen-access/useAccessDraft";
import { useAccessSave } from "./carmen-access/useAccessSave";
import { useAutomationSeed } from "./carmen-access/useAutomationSeed";
import { useManusGroupSync } from "./carmen-access/useManusGroupSync";
import { useConversationAccessQueries } from "./carmen-access/useConversationAccessQueries";

/** Who may talk to Carmen on WhatsApp, in which groups, and for which clients. */
export function CarmenConversationAccessTab({
  agent,
}: {
  agent: { id: string; name: string };
}) {
  const { tenantId } = useCurrentTenant();
  const data = useConversationAccessQueries(tenantId, agent.id);
  const draft = useAccessDraft(data);
  const autoSyncFromAutomation = useAutomationSeed(
    tenantId,
    agent.id,
    data,
    draft,
  );
  const { syncManusGroups, groupsCountMismatch } = useManusGroupSync(
    tenantId,
    data,
  );
  const { importFromAutomation, save, introduce } = useAccessSave(
    tenantId,
    agent.id,
    data,
    draft,
  );

  const approvedCount = useMemo(
    () => (data.identities || []).filter((i) => i.status === "approved").length,
    [data.identities],
  );

  if (
    data.policyLoading ||
    data.groupsLoading ||
    data.automationLoading ||
    autoSyncFromAutomation.isPending
  ) {
    return (
      <div className="flex justify-center py-12" dir="rtl">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="w-full space-y-6" dir="rtl">
      <AccessHeader
        agentName={agent.name}
        approvedCount={approvedCount}
        syncManusGroups={syncManusGroups}
        importFromAutomation={importFromAutomation}
        canImport={!!data.automationCfg}
        save={save}
      />
      <PrivatePhonesCard draft={draft} />
      <ManusGroupsCard
        data={data}
        draft={draft}
        groupsCountMismatch={groupsCountMismatch}
        syncing={syncManusGroups.isPending}
        introduce={introduce}
      />
      <ClientGroupsCard data={data} draft={draft} />
      <Card className="p-4 w-full">
        <Label className="block mb-2 text-right">הודעת deny (אופציונלי)</Label>
        <Input
          value={draft.denyMessage}
          onChange={(e) => draft.setDenyMessage(e.target.value)}
          placeholder="אני לא מזהה אותך…"
          className="text-right"
        />
      </Card>
    </div>
  );
}
