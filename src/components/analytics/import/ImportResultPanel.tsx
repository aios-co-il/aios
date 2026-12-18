import { AlertCircle, CheckCircle2 } from "lucide-react";
import type { ImportResult } from "./runImport";

/** How many sessions were imported, and the first five errors. */
export function ImportResultPanel({ result }: { result: ImportResult }) {
  return (
    <div
      className={`p-4 rounded-lg ${result.success ? "bg-accent" : "bg-muted"}`}
    >
      <div className="flex items-center gap-2">
        {result.success ? (
          <CheckCircle2 className="h-5 w-5 text-primary" />
        ) : (
          <AlertCircle className="h-5 w-5 text-muted-foreground" />
        )}
        <span className="font-medium">יובאו {result.imported} רשומות</span>
      </div>
      {result.errors.length > 0 && (
        <div className="mt-2 text-sm text-muted-foreground">
          <p>שגיאות:</p>
          <ul className="list-disc list-inside max-h-24 overflow-y-auto">
            {result.errors.slice(0, 5).map((err, i) => (
              <li key={i}>{err}</li>
            ))}
            {result.errors.length > 5 && (
              <li>... ועוד {result.errors.length - 5} שגיאות</li>
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
