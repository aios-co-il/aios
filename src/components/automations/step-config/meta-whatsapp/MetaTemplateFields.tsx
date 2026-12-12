import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type {
  MetaConfigChange,
  MetaTemplateRow,
  MetaWhatsAppActionSettings,
} from "./types";

export function MetaTemplateFields({
  configuration,
  templates,
  loadingTemplates,
  onConfigChange,
}: {
  configuration: MetaWhatsAppActionSettings;
  templates: Array<MetaTemplateRow>;
  loadingTemplates: boolean;
  onConfigChange: MetaConfigChange;
}) {
  const variables: Array<string> = Array.isArray(
    configuration?.template_variables,
  )
    ? configuration.template_variables
    : [];

  function chooseTemplate(value: string) {
    onConfigChange("template_name", value);
    const selected = templates.find((row) => row.name === value);
    if (selected?.language) {
      onConfigChange("template_language", selected.language);
    }
  }

  return (
    <div className="space-y-3">
      <div className="space-y-2">
        <Label className="block text-right">תבנית מאושרת</Label>
        {loadingTemplates ? (
          <p className="text-xs text-muted-foreground">טוען תבניות...</p>
        ) : (
          <Select
            value={configuration?.template_name || ""}
            onValueChange={chooseTemplate}
          >
            <SelectTrigger dir="rtl">
              <SelectValue
                placeholder={
                  templates.length ? "בחרו תבנית" : "אין תבניות מאושרות"
                }
              />
            </SelectTrigger>
            <SelectContent>
              {templates.map((row) => (
                <SelectItem
                  key={`${row.name}-${row.language || "he"}`}
                  value={row.name}
                >
                  {row.name}
                  {row.language ? ` (${row.language})` : ""}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>
      <div className="space-y-2">
        <Label className="block text-right">שפת התבנית</Label>
        <Input
          value={configuration?.template_language || "he"}
          onChange={(event) =>
            onConfigChange("template_language", event.target.value)
          }
          dir="ltr"
          className="max-w-32"
        />
      </div>
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() =>
              onConfigChange("template_variables", [...variables, ""])
            }
          >
            הוסף משתנה {"{{n}}"}
          </Button>
          <Label className="text-right">משתני BODY לפי סדר (אופציונלי)</Label>
        </div>
        {variables.map((value, index) => (
          <Input
            key={`tvar-${index}`}
            value={value}
            onChange={(event) => {
              const next = [...variables];
              next[index] = event.target.value;
              onConfigChange("template_variables", next);
            }}
            placeholder={`ערך ל-{{${index + 1}}} או {{contact_name}}`}
            dir="rtl"
            className="text-right"
          />
        ))}
      </div>
    </div>
  );
}
