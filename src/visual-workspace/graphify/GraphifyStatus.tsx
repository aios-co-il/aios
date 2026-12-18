import { Skeleton } from "@/components/ui/skeleton";
import { Lock, Network } from "lucide-react";

/** Placeholder cards while the overview loads. */
export function GraphifyLoading() {
  return (
    <div className="p-6 space-y-4" dir="rtl">
      <Skeleton className="h-8 w-64" />
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {Array.from({ length: 8 }).map((_, i) => (
          <Skeleton key={i} className="h-28" />
        ))}
      </div>
    </div>
  );
}

/** The overview failed: admins only, or another error. */
export function GraphifyError({ error }: { error: unknown }) {
  const message = String((error as Error)?.message || "");
  const isForbidden = message.includes("limited to admins");
  return (
    <div
      className="flex flex-col items-center justify-center h-[50vh] text-center gap-3"
      dir="rtl"
    >
      <Lock className="h-8 w-8 text-muted-foreground" />
      <p className="text-sm text-muted-foreground max-w-md">
        {isForbidden
          ? "גרף המערכת זמין למנהלים בלבד."
          : `שגיאה בטעינת הגרף: ${message}`}
      </p>
    </div>
  );
}

/** No graph version is active yet. */
export function GraphifyInactive() {
  return (
    <div
      className="flex flex-col items-center justify-center h-[50vh] text-center gap-3"
      dir="rtl"
    >
      <Network className="h-8 w-8 text-muted-foreground" />
      <p className="text-sm text-muted-foreground">
        אין גרסת גרף פעילה. הרץ סנכרון Graphify כדי לטעון אחת.
      </p>
    </div>
  );
}
