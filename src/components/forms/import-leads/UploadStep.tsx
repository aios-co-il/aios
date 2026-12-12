import { FileSpreadsheet } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { LeadImportModel } from "./useLeadImport";

/** The upload step: pick a CSV or Excel file. */
export function UploadStep({ m }: { m: LeadImportModel }) {
  const { fileInputRef, handleFileUpload, isLoading } = m;
  return (
    <div className="space-y-4">
      <div className="flex flex-col items-center justify-center border-2 border-dashed rounded-lg p-8 space-y-4">
        <FileSpreadsheet className="h-12 w-12 text-muted-foreground" />
        <div className="text-center">
          <p className="text-sm text-muted-foreground mb-4">
            בחר קובץ CSV או Excel להעלאה
          </p>
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,.xlsx,.xls"
            onChange={handleFileUpload}
            className="hidden"
            id="leads-upload"
            disabled={isLoading}
          />
          <Button
            type="button"
            disabled={isLoading}
            onClick={() => fileInputRef.current?.click()}
          >
            {isLoading ? "טוען..." : "בחר קובץ"}
          </Button>
        </div>
      </div>
    </div>
  );
}
