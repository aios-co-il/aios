import { Input } from "@/components/ui/input";
import { ContactLookupEditor } from "./ContactLookupEditor";
import {
  GroupFieldSelect,
  PhoneFieldSelect,
  type FieldOption,
} from "./FieldSelects";
import { GroupLookupEditor } from "./GroupLookupEditor";
import type { Recipient } from "./recipientTypes";

interface RecipientValueEditorProps {
  tenantId: string | undefined;
  availableFields: Array<FieldOption>;
  value: Recipient;
  onChange: (next: Recipient) => void;
}

/** The editor that fits the recipient's type. */
export function RecipientValueEditor({
  tenantId,
  availableFields,
  value,
  onChange,
}: RecipientValueEditorProps) {
  switch (value.type) {
    case "phone_field":
      return (
        <PhoneFieldSelect
          availableFields={availableFields}
          value={value}
          onChange={onChange}
        />
      );
    case "phone_manual":
      return (
        <Input
          value={value.phone}
          onChange={(e) => onChange({ ...value, phone: e.target.value })}
          placeholder="050-1234567"
          dir="ltr"
          className="text-right h-9"
        />
      );
    case "group_field":
      return (
        <GroupFieldSelect
          availableFields={availableFields}
          value={value}
          onChange={onChange}
        />
      );
    case "group_manual":
      return (
        <Input
          value={value.group_id}
          onChange={(e) => onChange({ ...value, group_id: e.target.value })}
          placeholder="120363012345678901 או 120363...@g.us"
          dir="ltr"
          className="text-right h-9 font-mono text-xs"
        />
      );
    case "contact_lookup":
      return (
        <ContactLookupEditor
          tenantId={tenantId}
          value={value}
          onChange={onChange}
        />
      );
    case "group_lookup":
      return (
        <GroupLookupEditor
          tenantId={tenantId}
          value={value}
          onChange={onChange}
        />
      );
    default:
      return null;
  }
}
