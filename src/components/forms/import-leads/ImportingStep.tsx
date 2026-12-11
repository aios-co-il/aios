import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { LeadImportModel } from "./useLeadImport";

/** The import's progress, then its counts and a close button. */
export function ImportingStep({ m }: { m: LeadImportModel }) {
  const { isLoading, newValues, importResult, handleClose } = m;
  return (
    <div className="space-y-4 text-center py-8">
      {isLoading ? (
        <>
          <div className="animate-spin h-12 w-12 border-4 border-primary border-t-transparent rounded-full mx-auto" />
          <p className="text-muted-foreground">מייבא לידים...</p>
        </>
      ) : importResult ? (
        <>
          <div className="h-12 w-12 bg-green-100 rounded-full flex items-center justify-center mx-auto">
            <Check className="h-6 w-6 text-green-600" />
          </div>
          <div>
            <p className="font-medium">הייבוא הושלם בהצלחה!</p>
            <p className="text-sm text-muted-foreground">
              {importResult.updates} לידים עודכנו, {importResult.inserts} לידים
              חדשים נוספו
            </p>
            {(importResult.leadUpdates ?? 0) > 0 && (
              <p className="text-sm text-blue-600 mt-1">
                נוספו {importResult.leadUpdates} עדכונים ללידים
              </p>
            )}
            {newValues.length > 0 && (
              <p className="text-sm text-green-600 mt-1">
                נוצרו {newValues.filter((v) => v.type === "status").length}{" "}
                סטטוסים ו-{newValues.filter((v) => v.type === "tag").length}{" "}
                תגיות חדשות
              </p>
            )}
          </div>
          <Button onClick={handleClose}>סגור</Button>
        </>
      ) : null}
    </div>
  );
}
