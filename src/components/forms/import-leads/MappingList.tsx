import { ArrowLeft } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { LeadImportModel } from "./useLeadImport";

/** Each column with a sample value and the field it fills. */
export function MappingList({ m }: { m: LeadImportModel }) {
  const { rawData, mappings, updateMapping, systemFields } = m;
  return (
    <>
      <div className="text-sm font-medium mb-2">מיפוי שדות:</div>
      <div className="flex-1 min-h-[200px] max-h-[300px] overflow-auto border rounded-lg p-3">
        <div className="space-y-2 pe-4">
          {mappings.map((mapping, idx) => {
            const sampleValue = rawData[0]?.[mapping.csvColumn];
            const displaySample =
              sampleValue !== undefined &&
              sampleValue !== null &&
              sampleValue !== ""
                ? String(sampleValue)
                : "(ריק)";
            return (
              <div
                key={idx}
                className="flex items-center gap-3 p-2 bg-muted/50 rounded"
              >
                <div className="flex-1 min-w-0">
                  <div
                    className="font-mono text-sm truncate"
                    title={mapping.csvColumn}
                  >
                    {mapping.csvColumn}
                  </div>
                  <div
                    className="text-xs text-muted-foreground truncate"
                    title={displaySample}
                  >
                    דוגמה: {displaySample}
                  </div>
                </div>
                <ArrowLeft className="h-4 w-4 text-muted-foreground shrink-0" />
                <Select
                  value={mapping.systemField || "skip"}
                  onValueChange={(value) =>
                    updateMapping(mapping.csvColumn, value)
                  }
                >
                  <SelectTrigger className="w-[180px] shrink-0">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="skip">
                      <span className="text-muted-foreground">
                        דלג על שדה זה
                      </span>
                    </SelectItem>
                    {systemFields.map((field) => (
                      <SelectItem key={field.key} value={field.key}>
                        {field.label} {field.required && "*"}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
}
