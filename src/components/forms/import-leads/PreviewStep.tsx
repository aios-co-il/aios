import { ArrowRight, Check } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { NewValuesPanel } from "./NewValuesPanel";
import { PreviewTable } from "./PreviewTable";
import type { LeadImportModel } from "./useLeadImport";

/** The preview step: counts, new values, sample rows and the import button. */
export function PreviewStep({ m }: { m: LeadImportModel }) {
  const {
    isLoading,
    rawData,
    defaultAgencyId,
    agencies,
    updateColumnsCount,
    newValues,
    setStep,
    handleImport,
  } = m;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <Badge variant="secondary">{rawData.length} שורות לייבוא</Badge>
        <Badge variant="outline">
          {defaultAgencyId && defaultAgencyId !== "none"
            ? `סוכנות: ${agencies.find((a) => a.id === defaultAgencyId)?.name}`
            : "ללא סוכנות (תחת הארגון בלבד)"}
        </Badge>
        {updateColumnsCount > 0 && (
          <Badge variant="default" className="bg-blue-600">
            {updateColumnsCount} עמודות עדכונים
          </Badge>
        )}
      </div>

      {/* Update columns info */}
      {updateColumnsCount > 0 && (
        <div className="border rounded-lg p-3 bg-blue-50 dark:bg-blue-950/30 text-sm">
          <p className="text-blue-700 dark:text-blue-300">
            🔄 זוהו {updateColumnsCount} עמודות עדכונים (עדכון 1-
            {updateColumnsCount}). התוכן מכל עמודה יתווסף לעדכונים של הליד.
          </p>
        </div>
      )}

      {/* New values to be created */}
      {newValues.length > 0 && <NewValuesPanel m={m} />}

      <PreviewTable m={m} />

      <div className="flex justify-between pt-4">
        <Button variant="outline" onClick={() => setStep("mapping")}>
          <ArrowRight className="h-4 w-4 ml-2" />
          חזור למיפוי
        </Button>
        <Button onClick={handleImport} disabled={isLoading}>
          {isLoading ? "מייבא..." : "התחל ייבוא"}
          <Check className="h-4 w-4 mr-2" />
        </Button>
      </div>
    </div>
  );
}
