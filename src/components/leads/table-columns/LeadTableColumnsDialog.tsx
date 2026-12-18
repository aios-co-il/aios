/** The org-level switches for which columns the leads table shows. */
import { useState, type ReactNode } from "react";
import { Columns3 } from "lucide-react";
import { useCurrentTenant } from "@/hooks/useCurrentTenant";
import { useCustomFieldLabels } from "@/hooks/useCustomFieldLabels";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  LEAD_TABLE_TOGGLEABLE_COLUMNS,
  getLeadTableCustomColumns,
  isLeadTableColumnVisible,
  isLeadTableCustomColumnVisible,
  leadTableColumnVisibilityKey,
} from "@/lib/leadTableColumns";
import { LEAD_SYSTEM_FIELD_KEYS } from "@/lib/leadCustomFields";
import { LeadColumnSwitchRow } from "./LeadColumnSwitchRow";
import { useStoredLeadColumns } from "./useStoredLeadColumns";
import { useToggleLeadColumn } from "./useToggleLeadColumn";

export function LeadTableColumnsDialog({ trigger }: { trigger?: ReactNode }) {
  const { tenantId } = useCurrentTenant();
  const { isFieldVisible, getFieldLabel, fieldDefinitions } =
    useCustomFieldLabels("lead");
  const [open, setOpen] = useState(false);
  const customColumns = getLeadTableCustomColumns(
    fieldDefinitions,
    LEAD_SYSTEM_FIELD_KEYS,
  );
  const existingFields = useStoredLeadColumns(tenantId, open);
  const toggleMutation = useToggleLeadColumn(tenantId, existingFields);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger ?? (
          <Button
            variant="outline"
            size="icon"
            className="h-9 w-9 shrink-0"
            title="עמודות טבלה"
          >
            <Columns3 className="h-4 w-4" />
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-md" dir="rtl">
        <DialogHeader>
          <DialogTitle>עמודות טבלת לידים</DialogTitle>
          <DialogDescription>
            ההגדרה היא ברמת הארגון. עמודות נוספות כבויות עד שמפעילים אותן, ושדות
            מותאמים אישית מוצגים כברירת מחדל. את הסדר משנים בגרירת כותרת העמודה
            בטבלה, והוא אישי לכל משתמש.
          </DialogDescription>
        </DialogHeader>
        <div className="max-h-[60vh] space-y-3 overflow-y-auto py-2">
          {LEAD_TABLE_TOGGLEABLE_COLUMNS.map((field) => (
            <LeadColumnSwitchRow
              key={field.key}
              fieldKey={field.key}
              label={getFieldLabel(field.key, field.label)}
              checked={isLeadTableColumnVisible(field.key, isFieldVisible)}
              disabled={toggleMutation.isPending}
              onToggle={(checked) =>
                toggleMutation.mutate({
                  key: leadTableColumnVisibilityKey(field),
                  visible: checked,
                  label: field.label,
                  type: field.type,
                })
              }
            />
          ))}
          {customColumns.map((field) => (
            <LeadColumnSwitchRow
              key={field.field_key}
              fieldKey={field.field_key}
              label={field.field_label}
              checked={isLeadTableCustomColumnVisible(field, isFieldVisible)}
              disabled={toggleMutation.isPending}
              onToggle={(checked) =>
                toggleMutation.mutate({
                  key: field.visibilityKey,
                  visible: checked,
                  label: field.field_label,
                  type: field.field_type,
                })
              }
            />
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
