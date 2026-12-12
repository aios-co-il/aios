import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import type { FieldOption } from "./FieldSelects";
import { RecipientRow } from "./RecipientRow";
import { defaultForType, type Recipient } from "./recipientTypes";

interface Props {
  tenantId: string | undefined;
  availableFields: Array<FieldOption>;
  value: Array<Recipient>;
  onChange: (next: Array<Recipient>) => void;
}

/** Editable list of where a WhatsApp step sends; never empty. */
export function RecipientsListEditor({
  tenantId,
  availableFields,
  value,
  onChange,
}: Props) {
  const recipients = value.length > 0 ? value : [defaultForType("phone_field")];

  function updateAt(idx: number, next: Recipient) {
    const copy = [...recipients];
    copy[idx] = next;
    onChange(copy);
  }

  function removeAt(idx: number) {
    const copy = recipients.filter((_, i) => i !== idx);
    onChange(copy.length === 0 ? [defaultForType("phone_field")] : copy);
  }

  function add() {
    onChange([...recipients, defaultForType("phone_field")]);
  }

  return (
    <div className="space-y-3">
      <Label className="text-right block">יעדי שליחה</Label>
      <div className="space-y-2">
        {recipients.map((r, idx) => (
          <RecipientRow
            key={idx}
            tenantId={tenantId}
            availableFields={availableFields}
            value={r}
            onChange={(next) => updateAt(idx, next)}
            onRemove={() => removeAt(idx)}
            canRemove={recipients.length > 1}
          />
        ))}
      </div>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={add}
        className="w-full"
      >
        <Plus className="h-4 w-4 ml-1" />
        הוסף יעד
      </Button>
      <p className="text-xs text-muted-foreground text-right">
        ההודעה תישלח לכל היעדים ברשימה. כשל באחד לא יעצור את היתר.
      </p>
    </div>
  );
}
