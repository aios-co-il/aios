/** The recipients list of an email step: rows of field, manual or CRM-contact recipients. */
import { useMemo } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { EmailRecipientRow } from "./EmailRecipientRow";
import {
  defaultEmailRecipient,
  type EmailRecipient,
  type FieldOption,
} from "./emailRecipientTypes";

interface Props {
  tenantId: string | undefined;
  availableFields: Array<FieldOption>;
  value: Array<EmailRecipient>;
  onChange: (next: Array<EmailRecipient>) => void;
}

const isEmailField = (f: FieldOption) =>
  f.key === "email" ||
  f.key.includes("email") ||
  f.key.includes("mail") ||
  f.key.includes("מייל") ||
  f.key.includes("אימייל");

export function EmailRecipientsListEditor({
  tenantId,
  availableFields,
  value,
  onChange,
}: Props) {
  const recipients =
    value.length > 0 ? value : [defaultEmailRecipient("email_field")];

  const updateAt = (idx: number, next: EmailRecipient) => {
    const copy = [...recipients];
    copy[idx] = next;
    onChange(copy);
  };

  const removeAt = (idx: number) => {
    const copy = recipients.filter((_, i) => i !== idx);
    onChange(copy.length === 0 ? [defaultEmailRecipient("email_field")] : copy);
  };

  const add = () =>
    onChange([...recipients, defaultEmailRecipient("email_field")]);

  const emailFields = useMemo(
    () => availableFields.filter(isEmailField),
    [availableFields],
  );

  return (
    <div className="space-y-3">
      <Label className="text-right block">נמענים</Label>
      <div className="space-y-2">
        {recipients.map((r, idx) => (
          <EmailRecipientRow
            key={idx}
            tenantId={tenantId}
            emailFields={
              emailFields.length
                ? emailFields
                : [{ key: "email", label: "אימייל" }]
            }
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
        הוסף נמען
      </Button>
      <p className="text-xs text-muted-foreground text-right">
        ניתן להוסיף כמה נמענים. באימייל ידני אפשר להזין כמה כתובות מופרדות
        בפסיק.
      </p>
    </div>
  );
}
