import { AlertCircle, CheckCircle, Loader2, Webhook } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { ManusIntegration } from "./useManusIntegration";

/** A muted status line with its icon. */
function StatusLine({
  ok,
  children,
}: {
  ok: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-center gap-2 text-sm text-muted-foreground">
      {ok ? (
        <CheckCircle className="h-4 w-4 text-green-500" />
      ) : (
        <AlertCircle className="h-4 w-4 text-yellow-500" />
      )}
      {children}
    </div>
  );
}

/** Connection status; when connected, the key and webhook state and actions. */
export function ManusStatusCard({ manus }: { manus: ManusIntegration }) {
  const { isConnected, settings } = manus;
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          סטטוס חיבור
          <Badge
            variant={isConnected ? "default" : "secondary"}
            className={isConnected ? "bg-green-500" : ""}
          >
            {isConnected ? "מחובר" : "לא מחובר"}
          </Badge>
        </CardTitle>
      </CardHeader>
      {isConnected && (
        <CardContent className="space-y-3">
          <StatusLine ok>מפתח API מוגדר</StatusLine>
          {settings.webhook_id ? (
            <StatusLine ok>Webhook רשום (ID: {settings.webhook_id})</StatusLine>
          ) : (
            <StatusLine ok={false}>
              Webhook לא רשום — לא תתקבלנה תוצאות אוטומטיות
            </StatusLine>
          )}
          <div className="flex gap-2 pt-2">
            <Button
              variant="outline"
              size="sm"
              onClick={manus.testConnection}
              disabled={manus.testing}
            >
              {manus.testing && (
                <Loader2 className="h-4 w-4 animate-spin ml-2" />
              )}
              בדוק חיבור
            </Button>
            {!settings.webhook_id && (
              <Button
                variant="outline"
                size="sm"
                onClick={manus.registerWebhook}
              >
                <Webhook className="h-4 w-4 ml-2" />
                רשום Webhook
              </Button>
            )}
            <Button variant="destructive" size="sm" onClick={manus.disconnect}>
              נתק
            </Button>
          </div>
        </CardContent>
      )}
    </Card>
  );
}
