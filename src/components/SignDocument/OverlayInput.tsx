import type { ChangeEvent, KeyboardEvent } from "react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  getFieldLabel,
  type DocumentField,
} from "@/components/signatures/signatureFieldTypes";
import { isFieldRequired } from "@/lib/signatureFieldGuide";
import { sanitizeFieldInput } from "@/lib/signatureFieldValidation";
import { fieldInputAttributes } from "./fieldInputAttributes";
import type { SigningSession } from "./useSigningSession";

type FieldElement = HTMLInputElement | HTMLTextAreaElement;

/** A text input placed on the page; Enter moves on (Ctrl/Cmd+Enter in an address). */
export function OverlayInput({
  session,
  field,
  fontSize,
}: {
  session: SigningSession;
  field: DocumentField;
  fontSize: number;
}) {
  const { fieldValues } = session;
  const input = fieldInputAttributes(field.type, fieldValues[field.id]);
  const props = {
    value: fieldValues[field.id] ?? "",
    onChange: (event: ChangeEvent<FieldElement>) => {
      const value = sanitizeFieldInput(field.type, event.target.value);
      session.setFieldValues((values) => ({ ...values, [field.id]: value }));
      session.guideTo(field.id);
    },
    onFocus: () => session.guideTo(field.id),
    onKeyDown: (event: KeyboardEvent<FieldElement>) => {
      if (event.key !== "Enter") {
        return;
      }
      if (field.type === "address" && !event.metaKey && !event.ctrlKey) {
        return;
      }
      event.preventDefault();
      session.advanceFrom(fieldValues, field.id);
    },
    placeholder: `${field.label || getFieldLabel(field.type)}${isFieldRequired(field) ? " *" : ""}`,
    "aria-label": field.label || getFieldLabel(field.type),
    required: isFieldRequired(field),
    ...input.attributes,
    className: `w-full h-full min-h-0 rounded-sm resize-none bg-white/95 px-1 py-0 leading-tight ${input.attributes.className}`,
    style: { fontSize },
  };
  return field.type === "address" ? (
    <Textarea {...props} />
  ) : (
    <Input {...props} type={input.type} />
  );
}
