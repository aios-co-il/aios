import { ArrowLeft, ArrowRight, FileSpreadsheet } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { MappingDefaults } from "./MappingDefaults";
import { MappingList } from "./MappingList";
import type { LeadImportModel } from "./useLeadImport";

/** The mapping step: defaults, column mapping and missing required fields. */
export function MappingStep({ m }: { m: LeadImportModel }) {
  const {
    fileName,
    rawData,
    missingRequiredFields,
    resetState,
    handleProceedToPreview,
  } = m;
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <FileSpreadsheet className="h-4 w-4" />
        <span>{fileName}</span>
        <Badge variant="secondary">{rawData.length} שורות</Badge>
      </div>

      <MappingDefaults m={m} />

      <MappingList m={m} />

      {missingRequiredFields.length > 0 && (
        <p className="text-sm text-destructive">
          * חובה למפות: {missingRequiredFields.map((f) => f.label).join(", ")}
        </p>
      )}

      <div className="flex justify-between pt-4 border-t mt-4 sticky bottom-0 bg-background pb-1">
        <Button variant="outline" onClick={resetState}>
          <ArrowRight className="h-4 w-4 ml-2" />
          חזור
        </Button>
        <Button
          onClick={handleProceedToPreview}
          disabled={missingRequiredFields.length > 0}
        >
          המשך לתצוגה מקדימה
          <ArrowLeft className="h-4 w-4 mr-2" />
        </Button>
      </div>
    </div>
  );
}
