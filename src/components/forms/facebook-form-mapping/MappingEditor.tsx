import { Loader2, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { FieldMappingList } from "./FieldMappingList";
import { FormPicker } from "./FormPicker";
import { PagePicker } from "./PagePicker";
import { RoutingFields } from "./RoutingFields";
import { SalesPeopleAndTag } from "./SalesPeopleAndTag";
import type { FormMappingSection } from "./useFormMappingSection";

/** Adding or editing one form's mapping: page, form, fields and routing. */
export function MappingEditor({ m }: { m: FormMappingSection }) {
  const save = m.saveMappingsMutation;
  return (
    <>
      {m.showFormEditor && (
        <div className="flex items-center justify-between pb-2 border-b">
          <Label className="text-base font-medium">
            {m.editingFormId ? "עריכת טופס" : "הוספת טופס חדש"}
          </Label>
          <Button variant="ghost" size="sm" onClick={m.cancelEditing}>
            ביטול
          </Button>
        </div>
      )}

      <PagePicker m={m} />

      {m.selectedPageId && <FormPicker m={m} />}

      {m.selectedForm && (
        <div className="space-y-4 border-t pt-4">
          <FieldMappingList m={m} form={m.selectedForm} />
          <RoutingFields m={m} />
          <SalesPeopleAndTag m={m} />
          <Button
            onClick={() => save.mutate()}
            disabled={save.isPending}
            className="w-full gap-2"
          >
            {save.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            שמור מיפוי
          </Button>
        </div>
      )}
    </>
  );
}
