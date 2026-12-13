import { Clock } from "lucide-react";

export function HistoryLoading() {
  return (
    <div className="flex items-center justify-center p-8">
      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
    </div>
  );
}

export function HistoryEmpty() {
  return (
    <div className="text-center p-8 text-muted-foreground">
      <Clock className="h-10 w-10 mx-auto mb-3 opacity-40" />
      <p>אין ריצות עדיין</p>
      <p className="text-xs mt-1">הרץ טסט כדי לראות תוצאות כאן</p>
    </div>
  );
}
