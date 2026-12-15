import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  RefreshCw,
  Share2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { useUserIntegrations } from "@/hooks/useUserIntegrations";
import type { GoogleAnalyticsActions } from "./useGoogleAnalyticsActions";

export type GoogleAnalyticsIntegration = NonNullable<
  ReturnType<typeof useUserIntegrations>["data"]
>[number];

/** When the account was connected; renders exactly what the page always rendered for odd values. */
function ConnectedAt({
  settings,
}: {
  settings: Record<string, unknown> | null;
}) {
  // Preserve React's numeric children (0 and NaN) while narrowing.
  const connectedAt = settings?.connected_at;
  if (typeof connectedAt === "number" && !connectedAt) {
    return connectedAt;
  }
  return (
    !!settings &&
    Boolean(connectedAt) && (
      <p className="text-xs text-muted-foreground">
        חובר:{" "}
        {new Date(settings.connected_at as string).toLocaleDateString("he-IL")}
      </p>
    )
  );
}

/** One connected Google account: status, badges and its actions. */
export function GoogleAnalyticsAccountRow({
  integration,
  actions,
  onShare,
}: {
  integration: GoogleAnalyticsIntegration;
  actions: GoogleAnalyticsActions;
  onShare: (email: string) => void;
}) {
  const s = integration.settings as Record<string, unknown> | null;
  const email = (s?.google_email as string) || "חשבון לא ידוע";
  const isOwn = integration._isOwn;
  const sharedByName = integration._sharedByName;
  const needsReauth = Boolean(s?.needs_reauth);
  const { isConnecting, disconnect } = actions;

  return (
    <div
      className={`flex items-center justify-between p-3 border rounded-lg ${needsReauth ? "bg-destructive/10 border-destructive/40" : "bg-muted/30"}`}
    >
      <div className="flex items-center gap-3">
        {needsReauth ? (
          <AlertCircle className="h-5 w-5 text-destructive shrink-0" />
        ) : (
          <CheckCircle2 className="h-5 w-5 text-green-600 shrink-0" />
        )}
        <div>
          <div className="flex items-center gap-2">
            <p className="font-medium text-sm">{email}</p>
            {!isOwn && (
              <Badge variant="secondary" className="text-xs">
                שותף {sharedByName ? `ע"י ${sharedByName}` : ""}
              </Badge>
            )}
            {needsReauth && (
              <Badge variant="destructive" className="text-xs">
                נדרש חיבור מחדש
              </Badge>
            )}
          </div>
          <ConnectedAt settings={s} />
          {needsReauth && (
            <p className="text-xs text-destructive mt-1">
              החיבור לגוגל בוטל או פג תוקף. לחץ על "חבר מחדש" כדי לחדש את הגישה.
            </p>
          )}
        </div>
      </div>
      <div className="flex gap-2">
        {isOwn && (
          <Button
            variant={needsReauth ? "destructive" : "outline"}
            size="sm"
            onClick={() =>
              actions.connect(false, (s?.google_email as string) || undefined)
            }
            disabled={isConnecting}
            title="חידוש ההרשאה מול Google לחשבון הזה"
          >
            {isConnecting ? (
              <Loader2 className="h-4 w-4 ml-1 animate-spin" />
            ) : (
              <RefreshCw className="h-4 w-4 ml-1" />
            )}
            חבר מחדש
          </Button>
        )}
        <Button
          variant="outline"
          size="sm"
          onClick={() => onShare(email)}
          title={
            isOwn ? "שתף עם חברי צוות" : "צפה בשיתופים (חיבור משותף בארגון)"
          }
        >
          <Share2 className="h-4 w-4 ml-1" />
          {isOwn ? "שתף" : "שיתופים"}
        </Button>
        {isOwn && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => disconnect.mutate(integration.id)}
            disabled={disconnect.isPending}
          >
            נתק
          </Button>
        )}
      </div>
    </div>
  );
}
