import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import {
  type DocumentField,
  type SignatureFieldType,
  SIGNATURE_FIELD_OPTIONS,
  getFieldLabel,
  isSignatureFieldType,
} from "./signatureFieldTypes";

const FILL_TYPES = SIGNATURE_FIELD_OPTIONS.filter(
  (option) => !isSignatureFieldType(option.type),
);
const AUTOFILL_OPTIONS: Array<{
  value: NonNullable<DocumentField["autofill"]>;
  label: string;
}> = [
  { value: "none", label: "נשאר ריק" },
  { value: "full_name", label: "שם הליד" },
  { value: "company_name", label: "שם החברה" },
];

/** Type and autofill pickers for a placed fill field; the type sets how the signer's input is checked. */
export function SignatureFillFieldSettings({
  field,
  onChange,
}: {
  field: DocumentField;
  onChange: (patch: Partial<DocumentField>) => void;
}) {
  return (
    <>
      <Select
        value={field.type}
        onValueChange={(type) => {
          const option = FILL_TYPES.find((fillType) => fillType.type === type);
          if (option) {
            onChange(typeChange(field, option.type));
          }
        }}
      >
        <SelectTrigger className="h-7 w-32 text-xs" aria-label="סוג שדה">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {FILL_TYPES.map((option) => (
            <SelectItem key={option.type} value={option.type}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Select
        value={field.autofill || "none"}
        onValueChange={(value) => {
          const option = AUTOFILL_OPTIONS.find((item) => item.value === value);
          if (option) {
            onChange({ autofill: option.value });
          }
        }}
      >
        <SelectTrigger className="h-7 w-36 text-xs" aria-label="מילוי אוטומטי">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {AUTOFILL_OPTIONS.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </>
  );
}

const AUTOFILL_TYPES: Record<string, Array<SignatureFieldType>> = {
  full_name: ["text", "full_name", "first_name", "last_name"],
  company_name: ["text", "company_name"],
};

/** A type change that refreshes a default label and drops an autofill source the new type cannot hold. */
function typeChange(field: DocumentField, type: SignatureFieldType) {
  const label =
    field.label === getFieldLabel(field.type)
      ? getFieldLabel(type)
      : field.label;
  const keepsAutofill =
    !field.autofill ||
    field.autofill === "none" ||
    AUTOFILL_TYPES[field.autofill]?.includes(type);
  return { type, label, autofill: keepsAutofill ? field.autofill : "none" };
}
