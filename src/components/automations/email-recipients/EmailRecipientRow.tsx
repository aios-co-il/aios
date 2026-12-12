import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { EmailContactLookupEditor } from "./EmailContactLookupEditor";
import { EmailFieldSelect } from "./EmailFieldSelect";
import {
  EMAIL_RECIPIENT_TYPE_LABELS,
  defaultEmailRecipient,
  type EmailRecipient,
  type FieldOption,
} from "./emailRecipientTypes";

interface RowProps {
  tenantId: string | undefined;
  emailFields: Array<FieldOption>;
  availableFields: Array<FieldOption>;
  value: EmailRecipient;
  onChange: (next: EmailRecipient) => void;
}

/** One recipient: its type, a remove button when allowed, and its value editor. */
export function EmailRecipientRow({
  onRemove,
  canRemove,
  ...props
}: RowProps & { onRemove: () => void; canRemove: boolean }) {
  return (
    <div className="rounded-lg border bg-muted/20 p-2 space-y-2">
      <div className="flex items-center gap-2">
        <Select
          value={props.value.type}
          onValueChange={(v) =>
            props.onChange(defaultEmailRecipient(v as EmailRecipient["type"]))
          }
        >
          <SelectTrigger className="text-right flex-1 h-9">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {(
              Object.keys(EMAIL_RECIPIENT_TYPE_LABELS) as Array<
                EmailRecipient["type"]
              >
            ).map((t) => (
              <SelectItem key={t} value={t}>
                {EMAIL_RECIPIENT_TYPE_LABELS[t]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {canRemove && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onRemove}
            className="h-9 w-9 text-destructive"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        )}
      </div>
      <EmailRecipientValueEditor {...props} />
    </div>
  );
}

function EmailRecipientValueEditor({
  tenantId,
  emailFields,
  availableFields,
  value,
  onChange,
}: RowProps) {
  if (value.type === "email_field") {
    return (
      <EmailFieldSelect
        value={value.field}
        onChange={(v) => onChange({ ...value, field: v })}
        emailFields={emailFields}
        availableFields={availableFields}
      />
    );
  }
  if (value.type === "email_manual") {
    return (
      <Input
        value={value.email}
        onChange={(e) => onChange({ ...value, email: e.target.value })}
        placeholder="email@example.com או כמה כתובות מופרדות בפסיק"
        dir="ltr"
        className="text-right h-9"
      />
    );
  }
  if (value.type === "contact_lookup") {
    return (
      <EmailContactLookupEditor
        tenantId={tenantId}
        value={value}
        onChange={onChange}
      />
    );
  }
  return null;
}
