import { Loader2, Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  isConnectionFor,
  type UnifiedState,
  type WorkspaceIntegration,
} from "./useUnifiedConnections";

/** One workspace integration; a click opens the provider picker. */
function IntegrationCard({
  integration,
  isConnected,
  onPick,
}: {
  integration: WorkspaceIntegration;
  isConnected: boolean;
  onPick: () => void;
}) {
  return (
    <Card
      className={`hover:bg-muted/50 transition-colors cursor-pointer ${isConnected ? "border-green-500/50" : ""}`}
      onClick={onPick}
    >
      <CardContent className="p-4 flex items-center gap-3">
        {integration.icon_url ? (
          <img
            src={integration.icon_url}
            alt={integration.name}
            className="h-10 w-10 rounded object-contain"
          />
        ) : (
          <div className="h-10 w-10 rounded bg-primary/10 flex items-center justify-center text-sm font-bold text-primary">
            {integration.name.charAt(0)}
          </div>
        )}
        <div className="flex-1">
          <div className="flex items-center gap-2">
            <p className="font-medium">{integration.name}</p>
            {isConnected && (
              <Badge variant="default" className="bg-green-500/90 text-xs">
                מחובר
              </Badge>
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            {integration.categories.join(", ")}
          </p>
        </div>
        {!isConnected && <Plus className="h-4 w-4 text-muted-foreground" />}
      </CardContent>
    </Card>
  );
}

/** The available integrations tab, from the Unified.to workspace. */
export function UnifiedAvailableTab({
  state,
  onPick,
}: {
  state: UnifiedState;
  onPick: (integration: WorkspaceIntegration) => void;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>אינטגרציות זמינות</CardTitle>
        <CardDescription>
          אינטגרציות פעילות ב-Unified.to — לחץ לחיבור
        </CardDescription>
      </CardHeader>
      <CardContent>
        {state.availableLoading ? (
          <div className="flex justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : state.available.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {state.available.map((integration) => (
              <IntegrationCard
                key={integration.type}
                integration={integration}
                isConnected={state.active.some((conn) =>
                  isConnectionFor(conn, integration),
                )}
                onPick={() => onPick(integration)}
              />
            ))}
          </div>
        ) : (
          <div className="text-center py-12 space-y-3">
            <p className="text-muted-foreground">
              לא נמצאו אינטגרציות פעילות ב-Unified.to
            </p>
            <p className="text-sm text-muted-foreground">
              הפעל אינטגרציות בדשבורד של Unified.to כדי שיופיעו כאן
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
