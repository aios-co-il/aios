import { CheckCircle2, Link2, Loader2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  isConnectionFor,
  type UnifiedConnection,
  type UnifiedState,
} from "./useUnifiedConnections";

/** One active connection with its icon, category, date and delete button. */
function ConnectionCard({
  conn,
  state,
}: {
  conn: UnifiedConnection;
  state: UnifiedState;
}) {
  const settings = conn.settings || {};
  const iconUrl = state.available.find((wi) =>
    isConnectionFor(conn, wi),
  )?.icon_url;
  return (
    <Card className="border-green-500/50">
      <CardContent className="p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            {iconUrl ? (
              <img
                src={iconUrl}
                alt={settings.integration_name}
                className="h-10 w-10 rounded object-contain"
              />
            ) : (
              <div className="p-2 rounded-lg bg-green-500/10 text-green-600">
                <Link2 className="h-5 w-5" />
              </div>
            )}
            <div>
              <p className="font-medium">
                {settings.integration_name || conn.integration_type}
              </p>
              <p className="text-xs text-muted-foreground">
                {settings.unified_category || "—"}
              </p>
            </div>
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => state.remove(conn.id)}
          >
            <Trash2 className="h-4 w-4 text-destructive" />
          </Button>
        </div>
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <div className="flex items-center gap-1">
            <CheckCircle2 className="h-3.5 w-3.5 text-green-500" />
            <span className="text-green-600 font-medium">פעיל</span>
          </div>
          <span>
            {settings.connected_at
              ? new Date(settings.connected_at).toLocaleDateString("he-IL")
              : "—"}
          </span>
        </div>
      </CardContent>
    </Card>
  );
}

/** The active connections tab. */
export function UnifiedActiveTab({ state }: { state: UnifiedState }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>אינטגרציות פעילות</CardTitle>
        <CardDescription>כל השירותים המחוברים דרך Unified.to</CardDescription>
      </CardHeader>
      <CardContent>
        {state.activeLoading ? (
          <div className="flex justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : state.active.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {state.active.map((conn) => (
              <ConnectionCard key={conn.id} conn={conn} state={state} />
            ))}
          </div>
        ) : (
          <div className="text-center py-12 space-y-3">
            <Link2 className="h-12 w-12 text-muted-foreground/40 mx-auto" />
            <p className="text-muted-foreground">אין חיבורים פעילים עדיין</p>
            <p className="text-sm text-muted-foreground">
              עבור ללשונית "אינטגרציות זמינות" כדי לחבר שירות חדש
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
