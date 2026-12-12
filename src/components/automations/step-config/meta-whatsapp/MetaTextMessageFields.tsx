import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { FieldOption, MetaConfigChange } from "./types";

export function MetaTextMessageFields({
  messageTemplate,
  availableFields,
  onConfigChange,
}: {
  messageTemplate: string | undefined;
  availableFields: Array<FieldOption>;
  onConfigChange: MetaConfigChange;
}) {
  return (
    <div className="space-y-2">
      <Label className="block text-right">תוכן ההודעה</Label>
      <Textarea
        value={messageTemplate || ""}
        onChange={(event) =>
          onConfigChange("message_template", event.target.value)
        }
        placeholder="שלום {{contact_name}}, ..."
        className="min-h-24 text-right"
        dir="rtl"
      />
      <div className="flex flex-wrap justify-end gap-1">
        {availableFields.slice(0, 8).map((field) => (
          <Button
            key={field.key}
            type="button"
            size="sm"
            variant="outline"
            className="h-7 text-[11px]"
            onClick={() =>
              onConfigChange(
                "message_template",
                `${messageTemplate || ""}{{${field.key}}}`,
              )
            }
          >
            {`{{${field.key}}}`}
          </Button>
        ))}
      </div>
    </div>
  );
}
