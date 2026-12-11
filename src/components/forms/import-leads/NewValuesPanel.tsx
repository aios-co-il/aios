import { Plus, Tag } from "lucide-react";
import { ColorPicker } from "@/components/ui/color-picker";
import type { LeadImportModel } from "./useLeadImport";

/** The statuses and tags the import will create, each with a color to pick. */
export function NewValuesPanel({ m }: { m: LeadImportModel }) {
  const { newValues, updateNewValueColor } = m;
  return (
    <div className="border rounded-lg p-4 bg-muted/30 space-y-3">
      <div className="flex items-center gap-2 text-sm font-medium">
        <Plus className="h-4 w-4 text-green-600" />
        <span>ערכים חדשים שייווצרו:</span>
      </div>

      {/* New Statuses */}
      {newValues.filter((v) => v.type === "status").length > 0 && (
        <div className="space-y-2">
          <div className="text-xs text-muted-foreground">סטטוסים חדשים:</div>
          <div className="flex flex-wrap gap-2">
            {newValues
              .filter((v) => v.type === "status")
              .map((status) => (
                <div
                  key={status.value}
                  className="flex items-center gap-2 bg-background p-2 rounded border"
                >
                  <ColorPicker
                    value={status.color}
                    onChange={(color) =>
                      updateNewValueColor(status.value, "status", color)
                    }
                    label={`צבע הסטטוס ${status.value}`}
                    className="h-6 w-6 rounded border"
                  />
                  <span className="text-sm">{status.value}</span>
                </div>
              ))}
          </div>
        </div>
      )}

      {/* New Tags */}
      {newValues.filter((v) => v.type === "tag").length > 0 && (
        <div className="space-y-2">
          <div className="text-xs text-muted-foreground flex items-center gap-1">
            <Tag className="h-3 w-3" />
            תגיות חדשות:
          </div>
          <div className="flex flex-wrap gap-2">
            {newValues
              .filter((v) => v.type === "tag")
              .map((tag) => (
                <div
                  key={tag.value}
                  className="flex items-center gap-2 bg-background p-2 rounded border"
                >
                  <ColorPicker
                    value={tag.color}
                    onChange={(color) =>
                      updateNewValueColor(tag.value, "tag", color)
                    }
                    label={`צבע התגית ${tag.value}`}
                    className="h-6 w-6 rounded border"
                  />
                  <span className="text-sm">{tag.value}</span>
                </div>
              ))}
          </div>
        </div>
      )}
    </div>
  );
}
