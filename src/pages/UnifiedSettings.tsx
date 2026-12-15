import { useState } from "react";
import { ArrowLeft } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useTenant } from "@/contexts/TenantContext";
import { useTenantPath } from "@/hooks/useTenantPath";
import UnifiedProviderPicker from "@/components/unified/UnifiedProviderPicker";
import { UnifiedActiveTab } from "@/components/integration-settings/unified/UnifiedActiveTab";
import { UnifiedAvailableTab } from "@/components/integration-settings/unified/UnifiedAvailableTab";
import {
  useUnifiedConnections,
  type WorkspaceIntegration,
} from "@/components/integration-settings/unified/useUnifiedConnections";

/** A tab label with its item count. */
function CountBadge({ count }: { count: number }) {
  return count > 0 ? (
    <Badge variant="secondary" className="mr-2 text-xs">
      {count}
    </Badge>
  ) : null;
}

/** Unified.to: active connections and the workspace's available integrations. */
export default function UnifiedSettings() {
  const navigate = useNavigate();
  const { buildPath } = useTenantPath();
  const { currentTenantId } = useTenant();
  const state = useUnifiedConnections(currentTenantId);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<{
    key: string;
    label: string;
  } | null>(null);
  const [directIntegrationType, setDirectIntegrationType] = useState<
    string | undefined
  >(undefined);

  /** Open the provider picker on this integration's category. */
  function pick(integration: WorkspaceIntegration) {
    const category = integration.categories[0] || integration.type;
    setSelectedCategory({ key: category, label: integration.name });
    setDirectIntegrationType(integration.type);
    setPickerOpen(true);
  }

  return (
    <div className="container mx-auto p-6 space-y-6" dir="rtl">
      <div className="flex items-center gap-4">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => navigate(buildPath("integrations"))}
        >
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div>
          <h1 className="text-3xl font-bold">Unified.to - מרכז אינטגרציות</h1>
          <p className="text-muted-foreground mt-1">
            חבר מאות שירותים חיצוניים דרך API אחד
          </p>
        </div>
      </div>
      <Tabs defaultValue="active" dir="rtl">
        <TabsList>
          <TabsTrigger value="active">
            חיבורים פעילים
            <CountBadge count={state.active.length} />
          </TabsTrigger>
          <TabsTrigger value="available">
            אינטגרציות זמינות
            <CountBadge count={state.available.length} />
          </TabsTrigger>
        </TabsList>
        <TabsContent value="active">
          <UnifiedActiveTab state={state} />
        </TabsContent>
        <TabsContent value="available">
          <UnifiedAvailableTab state={state} onPick={pick} />
        </TabsContent>
      </Tabs>
      <UnifiedProviderPicker
        open={pickerOpen}
        onOpenChange={(val) => {
          setPickerOpen(val);
          if (!val) {
            setDirectIntegrationType(undefined);
          }
        }}
        selectedCategory={selectedCategory}
        tenantId={currentTenantId || ""}
        directIntegrationType={directIntegrationType}
      />
    </div>
  );
}
