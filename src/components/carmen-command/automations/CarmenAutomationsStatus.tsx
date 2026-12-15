import { Bot, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

/** What shows instead of the list: no tenant, loading, a load error, or none yet. */
export function CarmenAutomationsStatus({
  kind,
  error,
  onRetry,
}: {
  kind: "no-tenant" | "loading" | "error" | "empty";
  error?: unknown;
  onRetry?: () => void;
}) {
  if (kind === "no-tenant") {
    return (
      <p className="text-sm text-muted-foreground text-center py-8">
        לא נבחר ארגון פעיל.
      </p>
    );
  }
  if (kind === "loading") {
    return (
      <div className="flex items-center justify-center py-10">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }
  if (kind === "error") {
    return (
      <div className="flex flex-col items-center gap-3 py-8 text-center">
        <p className="text-sm text-muted-foreground">
          לא הצלחנו לטעון את אוטומציות כרמן.
        </p>
        <p className="text-xs text-muted-foreground font-mono break-all">
          {(error as Error)?.message || "שגיאה לא ידועה"}
        </p>
        <Button variant="outline" size="sm" onClick={onRetry}>
          נסה שוב
        </Button>
      </div>
    );
  }
  return (
    <div className="rounded-lg border border-dashed p-8 text-center">
      <Bot className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
      <p className="text-sm text-muted-foreground">
        עדיין אין אוטומציות כרמן בארגון הזה.
      </p>
    </div>
  );
}
