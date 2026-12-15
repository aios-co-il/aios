import { Settings, Shield } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { useTenantPath } from "@/hooks/useTenantPath";
import type { ChatProvider } from "./chatProviders";

export interface ProviderActionsProps {
  provider: ChatProvider;
  togglePending: boolean;
  onToggle: (providerId: string, isActive: boolean) => void;
  onPermissions: (provider: ChatProvider) => void;
}

/** The on/off switch (when configured), the settings button and the permissions button. */
export function ProviderActions(props: ProviderActionsProps) {
  const { provider } = props;
  const navigate = useNavigate();
  const { buildPath } = useTenantPath();

  return (
    <>
      {provider.hasApiKey && (
        <div className="flex items-center justify-between p-4 rounded-lg border bg-muted/50">
          <div className="flex flex-col gap-1">
            <span className="font-medium text-sm">הפעלת ספק</span>
            <span className="text-xs text-muted-foreground">
              {provider.isActive
                ? "הספק פעיל כעת"
                : "הפעל ספק זה לשליחת הודעות"}
            </span>
          </div>
          <Switch
            checked={provider.isActive}
            onCheckedChange={(checked) => props.onToggle(provider.id, checked)}
            disabled={props.togglePending}
          />
        </div>
      )}
      <div className="flex gap-2">
        <Button
          onClick={() => navigate(buildPath(provider.settingsPath))}
          className="flex-1"
          variant={provider.hasApiKey ? "outline" : "default"}
        >
          <Settings className="h-4 w-4 ml-2" />
          {provider.hasApiKey ? "ניהול הגדרות" : "הגדר עכשיו"}
        </Button>
        {provider.hasApiKey && provider.integration && (
          <Button
            onClick={() => props.onPermissions(provider)}
            variant="outline"
            className="flex-shrink-0"
          >
            <Shield className="h-4 w-4 ml-2" />
            הרשאות
          </Button>
        )}
      </div>
    </>
  );
}
