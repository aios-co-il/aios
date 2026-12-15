import { useState } from "react";
import { Link2, Loader2, Settings, Workflow } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { MakeConnectionsTab } from "@/components/integration-settings/make/MakeConnectionsTab";
import { MakeHeader } from "@/components/integration-settings/make/MakeHeader";
import { MakeScenariosTab } from "@/components/integration-settings/make/MakeScenariosTab";
import { MakeSettingsTab } from "@/components/integration-settings/make/MakeSettingsTab";
import { useMakeIntegration } from "@/components/integration-settings/make/useMakeIntegration";

/** Make.com API settings: credentials, templates, connections and scenarios. */
export default function MakeSettings() {
  const state = useMakeIntegration();
  const [activeTab, setActiveTab] = useState("settings");

  if (state.isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6" dir="rtl">
      <MakeHeader isConnected={state.isConnected} />
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="settings" className="flex items-center gap-2">
            <Settings className="h-4 w-4" />
            הגדרות
          </TabsTrigger>
          <TabsTrigger
            value="connections"
            disabled={!state.isConnected}
            className="flex items-center gap-2"
          >
            <Link2 className="h-4 w-4" />
            חיבורים
          </TabsTrigger>
          <TabsTrigger
            value="scenarios"
            disabled={!state.isConnected}
            className="flex items-center gap-2"
          >
            <Workflow className="h-4 w-4" />
            Scenarios
          </TabsTrigger>
        </TabsList>
        <TabsContent value="settings" className="space-y-6">
          <MakeSettingsTab state={state} />
        </TabsContent>
        <TabsContent value="connections" className="space-y-6">
          <MakeConnectionsTab
            state={state}
            active={activeTab === "connections"}
          />
        </TabsContent>
        <TabsContent value="scenarios" className="space-y-6">
          <MakeScenariosTab state={state} active={activeTab === "scenarios"} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
