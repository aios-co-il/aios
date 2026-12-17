import { jsonString } from "@/lib/jsonFields";
import { Facebook, Settings2, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { mappingSalesPersonIds } from "./types";
import type { FormMappingSection } from "./useFormMappingSection";

/** One saved form: its routing summary and the edit and remove buttons. */
export function MappedFormRow({
  m,
  formId,
}: {
  m: FormMappingSection;
  formId: string;
}) {
  const mapping = m.existingFormMappings[formId];
  const agencyName = m.agencies.find((a) => a.id === mapping.agency_id)?.name;
  const clientName = m.clients.find(
    (client) => client.id === mapping.client_id,
  )?.name;
  const salesPersonNames = mappingSalesPersonIds(mapping)
    .map((id) => m.salesPeople.find((sp) => sp.id === id)?.full_name)
    .filter(Boolean)
    .join(", ");
  const tagName = m.tags.find((t) => t.id === mapping.tag_id)?.name;
  const fieldCount = Object.values(mapping.field_mappings || {}).filter(
    (v) => v !== "skip",
  ).length;

  return (
    <div className="flex items-center justify-between p-4 border rounded-lg bg-muted/30">
      <div className="space-y-1">
        <div className="flex items-center gap-2">
          <Facebook className="h-4 w-4 text-[#1877F2]" />
          <span className="font-medium">
            {mapping.form_name || `טופס ${formId}`}
          </span>
          <Badge variant="secondary" className="text-xs">
            {fieldCount} שדות ממופים
          </Badge>
          {mapping.create_crm_lead === false && (
            <Badge
              variant="outline"
              className="text-xs border-amber-500/40 text-amber-700"
            >
              התראה בלבד
            </Badge>
          )}
        </div>
        <div className="flex flex-wrap gap-2 text-sm text-muted-foreground">
          {agencyName && <span>סוכנות: {agencyName}</span>}
          {agencyName && clientName && <span>•</span>}
          {clientName && <span>לקוח מקבל: {clientName}</span>}
          {(agencyName || clientName) && salesPersonNames && <span>•</span>}
          {salesPersonNames && <span>אנשי מכירות: {salesPersonNames}</span>}
          {(agencyName || salesPersonNames) && tagName && <span>•</span>}
          {tagName && <span>תווית: {tagName}</span>}
        </div>
      </div>
      <div className="flex items-center gap-2">
        <Button
          variant="ghost"
          size="icon"
          onClick={() =>
            m.startEditing(
              formId,
              mapping,
              jsonString(m.existingSettings, "page_id"),
            )
          }
          title="ערוך מיפוי"
        >
          <Settings2 className="h-4 w-4" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          onClick={() => {
            if (confirm("האם אתה בטוח שברצונך להסיר טופס זה?")) {
              m.deleteFormMutation.mutate(formId);
            }
          }}
          disabled={m.deleteFormMutation.isPending}
          title="הסר טופס"
          className="text-destructive hover:text-destructive"
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
