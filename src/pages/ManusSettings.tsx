import { ArrowLeft, Brain, Loader2 } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useTenantPath } from "@/hooks/useTenantPath";
import { ManusApiKeyCard } from "@/components/integration-settings/manus/ManusApiKeyCard";
import { ManusCapabilitiesCard } from "@/components/integration-settings/manus/ManusCapabilitiesCard";
import { ManusStatusCard } from "@/components/integration-settings/manus/ManusStatusCard";
import { useManusIntegration } from "@/components/integration-settings/manus/useManusIntegration";

/** Manus AI: API key, webhook and connection status. */
export default function ManusSettings() {
  const navigate = useNavigate();
  const { buildPath } = useTenantPath();
  const manus = useManusIntegration();

  if (manus.isLoading) {
    return (
      <div className="container mx-auto p-6">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    );
  }

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex items-center gap-4">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => navigate(buildPath("integrations"))}
        >
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-3">
            <Brain className="h-8 w-8 text-primary" />
            Manus AI
          </h1>
          <p className="text-muted-foreground mt-1">
            סוכן AI מתקדם לביצוע משימות מורכבות — מחקר, יצירת מצגות, ניתוח
            נתונים ועוד
          </p>
        </div>
      </div>
      <ManusStatusCard manus={manus} />
      <ManusApiKeyCard manus={manus} />
      <ManusCapabilitiesCard />
    </div>
  );
}
