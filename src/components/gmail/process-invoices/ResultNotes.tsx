import { AlertCircle, X } from "lucide-react";

/** Counts of emails skipped for having no attachment and of rows that failed. */
export function ResultNotes({
  skippedCount,
  errorCount,
}: {
  skippedCount: number;
  errorCount: number;
}) {
  return (
    <>
      {skippedCount > 0 && (
        <div className="p-3 border-t">
          <p className="text-xs text-muted-foreground mb-1">
            <AlertCircle className="h-3 w-3 inline me-1" />
            {skippedCount} אימיילים בלי קבצים מצורפים (דולגו)
          </p>
        </div>
      )}

      {errorCount > 0 && (
        <div className="p-3 border-t">
          <p className="text-xs text-destructive mb-1">
            <X className="h-3 w-3 inline me-1" />
            {errorCount} שגיאות בעיבוד
          </p>
        </div>
      )}
    </>
  );
}
