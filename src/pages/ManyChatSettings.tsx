import { Key, Users } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useCurrentTenant } from "@/hooks/useCurrentTenant";
import { ManyChatSettingsTab } from "@/components/integration-settings/manychat/ManyChatSettingsTab";
import { ManyChatSyncTab } from "@/components/integration-settings/manychat/ManyChatSyncTab";
import { useManyChatIntegration } from "@/components/integration-settings/manychat/useManyChatIntegration";
import { useManyChatSync } from "@/components/integration-settings/manychat/useManyChatSync";

/** ManyChat settings: API key, meeting notifications and the lead sync. */
export default function ManyChatSettings() {
  const { tenantId } = useCurrentTenant();
  const state = useManyChatIntegration(tenantId);
  const sync = useManyChatSync(tenantId, state.isActive);

  return (
    <div className="container max-w-4xl py-8">
      <Tabs defaultValue="settings" className="w-full">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="settings">
            <Key className="h-4 w-4 ml-2" />
            הגדרות
          </TabsTrigger>
          <TabsTrigger value="sync" disabled={!state.isActive}>
            <Users className="h-4 w-4 ml-2" />
            סנכרון לידים
          </TabsTrigger>
        </TabsList>
        <TabsContent value="settings">
          <ManyChatSettingsTab tenantId={tenantId} state={state} />
        </TabsContent>
        <TabsContent value="sync">
          <ManyChatSyncTab sync={sync} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
