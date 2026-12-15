import { useState } from "react";
import { BarChart3, Zap } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useTenant } from "@/contexts/TenantContext";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { useUserIntegrations } from "@/hooks/useUserIntegrations";
import { ManageIntegrationPermissionsDialog } from "@/components/forms/ManageIntegrationPermissionsDialog";
import { AvailableDataCard } from "@/components/integration-settings/google-analytics/AvailableDataCard";
import { CloudConsoleSteps } from "@/components/integration-settings/google-analytics/CloudConsoleSteps";
import { DirectApiCard } from "@/components/integration-settings/google-analytics/DirectApiCard";
import { GoogleAnalyticsHeader } from "@/components/integration-settings/google-analytics/GoogleAnalyticsHeader";
import { MakeConnectionCard } from "@/components/integration-settings/google-analytics/MakeConnectionCard";
import { MakeScenarioSteps } from "@/components/integration-settings/google-analytics/MakeScenarioSteps";
import { useGaMakeConnection } from "@/components/integration-settings/google-analytics/useGaMakeConnection";
import { useGoogleAnalyticsActions } from "@/components/integration-settings/google-analytics/useGoogleAnalyticsActions";

interface SharingTarget {
  id: string | null;
  name: string;
  ownerId: string | null;
}

/** Google Analytics: direct OAuth accounts or a Make.com scenario. */
export default function GoogleAnalyticsSettings() {
  const { currentTenantId } = useTenant();
  const { userId } = useCurrentUser();
  const [activeTab, setActiveTab] = useState("direct");
  // Closing clears only the id, so the closing dialog keeps its name.
  const [sharing, setSharing] = useState<SharingTarget>({
    id: null,
    name: "",
    ownerId: null,
  });
  const { data: integrations = [], isLoading } = useUserIntegrations(
    currentTenantId,
    "google_analytics",
  );
  const make = useGaMakeConnection(currentTenantId);
  const actions = useGoogleAnalyticsActions(currentTenantId, userId);

  return (
    <div className="container mx-auto p-6 space-y-6">
      <GoogleAnalyticsHeader />
      <Tabs value={activeTab} onValueChange={setActiveTab} dir="rtl">
        <TabsList className="grid w-full grid-cols-2 max-w-md">
          <TabsTrigger value="direct" className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4" />
            API ישיר
            <Badge variant="secondary" className="text-xs">
              מומלץ
            </Badge>
          </TabsTrigger>
          <TabsTrigger value="make" className="flex items-center gap-2">
            <Zap className="h-4 w-4" />
            Make.com
          </TabsTrigger>
        </TabsList>
        <TabsContent value="make" className="space-y-6">
          <MakeConnectionCard make={make} />
          <MakeScenarioSteps />
        </TabsContent>
        <TabsContent value="direct" className="space-y-6">
          <DirectApiCard
            integrations={integrations}
            isLoading={isLoading}
            actions={actions}
            onShare={(integ, email) =>
              setSharing({
                id: integ.id,
                name: email,
                ownerId:
                  typeof integ.user_id === "string" ? integ.user_id : null,
              })
            }
          />
          <CloudConsoleSteps />
        </TabsContent>
      </Tabs>
      <AvailableDataCard />
      <ManageIntegrationPermissionsDialog
        open={!!sharing.id}
        onOpenChange={(open) => {
          if (!open) {
            setSharing({ ...sharing, id: null });
          }
        }}
        integrationId={sharing.id || ""}
        integrationName={`Google Analytics - ${sharing.name}`}
        integrationOwnerId={sharing.ownerId}
      />
    </div>
  );
}
