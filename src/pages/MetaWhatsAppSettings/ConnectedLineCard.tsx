import { CheckCircle2, Phone, Trash2 } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { LineTools } from "./LineTools";
import { OnPremiseAlert } from "./OnPremiseAlert";
import type { LineActions } from "./useLineActions";
import type { Integration } from "./types";

type Props = {
  integration: Integration;
  tenantId: string | null | undefined;
  userId: string | null | undefined;
  actions: LineActions;
  onShare: (integration: Integration) => void;
};

/** One connected line: its ids, sync progress, registration state and tools. */
export function ConnectedLineCard({
  integration,
  tenantId,
  userId,
  actions,
  onShare,
}: Props) {
  const { disconnectMutation } = actions;
  const settings = integration.settings ?? {};
  const progress = settings.history_sync_progress;
  return (
    <Card className="border-emerald-500/20">
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="h-5 w-5 text-emerald-600" />
            <div>
              <CardTitle className="text-lg">
                {settings.verified_name || integration.display_name}
              </CardTitle>
              <CardDescription dir="ltr" className="text-right">
                {settings.display_phone_number || settings.phone_number_id}
              </CardDescription>
            </div>
            {settings.coexistence_enabled && (
              <Badge variant="secondary">Coexistence</Badge>
            )}
            {settings.provider === "kapso" && (
              <Badge variant="secondary">Kapso</Badge>
            )}
            <Badge variant="outline">
              {settings.quality_rating || "מחובר"}
            </Badge>
          </div>
          {integration.user_id === userId && (
            <Button
              variant="ghost"
              size="icon"
              onClick={() => {
                if (confirm("להסיר את החיבור מ־AIOS? המספר לא יימחק מ־Meta.")) {
                  disconnectMutation.mutate(integration.id);
                }
              }}
            >
              <Trash2 className="h-4 w-4 text-destructive" />
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-3 text-sm md:grid-cols-2">
          <div>
            <Label className="text-xs text-muted-foreground">WABA ID</Label>
            <div className="font-mono text-xs" dir="ltr">
              {settings.waba_id || "—"}
            </div>
          </div>
          <div>
            <Label className="text-xs text-muted-foreground">
              Phone Number ID
            </Label>
            <div className="font-mono text-xs" dir="ltr">
              {settings.phone_number_id || "—"}
            </div>
          </div>
        </div>
        {settings.coexistence_enabled && typeof progress === "number" && (
          <div className="space-y-2">
            <div className="flex justify-between text-xs">
              <span>סנכרון היסטוריית WhatsApp</span>
              <span>{progress}%</span>
            </div>
            <Progress value={progress} />
          </div>
        )}
        {String(settings.platform_type ?? "").toUpperCase() ===
          "ON_PREMISE" && (
          <OnPremiseAlert
            integration={integration}
            settings={settings}
            userId={userId}
            actions={actions}
          />
        )}
        {settings.history_sync_error && (
          <Alert>
            <Phone className="h-4 w-4" />
            <AlertDescription>{settings.history_sync_error}</AlertDescription>
          </Alert>
        )}
        <LineTools
          integration={integration}
          settings={settings}
          tenantId={tenantId}
          userId={userId}
          onShare={onShare}
        />
      </CardContent>
    </Card>
  );
}
