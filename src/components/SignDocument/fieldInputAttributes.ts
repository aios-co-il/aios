import type { SignatureFieldType } from "@/components/signatures/signatureFieldTypes";
import {
  fieldInputMode,
  fieldValueError,
} from "@/lib/signatureFieldValidation";

/** Input attributes that follow a field's type and flag a value that does not fit it. */
export function fieldInputAttributes(
  type: SignatureFieldType,
  value: string | undefined,
) {
  const mode = fieldInputMode(type);
  const error = fieldValueError(type, value);
  return {
    error,
    /** The HTML input type; a textarea takes the attributes without it. */
    type: type === "phone" ? "tel" : type === "email" ? "email" : "text",
    attributes: {
      inputMode: mode.inputMode,
      dir: mode.dir,
      "aria-invalid": error !== null,
      title: error ?? undefined,
    },
    className: `${error ? "border-destructive ring-1 ring-destructive" : "border-primary"} ${
      mode.dir === "ltr" ? "text-left" : "text-right"
    }`,
  };
}
