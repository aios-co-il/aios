import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  getFieldLabel,
  isSignatureFieldType,
} from "@/components/signatures/signatureFieldTypes";
import { SignatureDateField } from "@/components/signatures/SignatureDateField";
import { isFieldRequired } from "@/lib/signatureFieldGuide";
import { sanitizeFieldInput } from "@/lib/signatureFieldValidation";
import { fieldInputAttributes } from "./fieldInputAttributes";
import { LEGACY_SIGNATURE } from "./signingTypes";
import type { SigningSession } from "./useSigningSession";

/** Fields and signature buttons under the document, for a text document or one with no placed signature. */
export function InlineFieldList({
  session,
  withFields,
}: {
  session: SigningSession;
  /** The document is text, so its fields are listed here rather than placed on a page. */
  withFields: boolean;
}) {
  const { myFields, fieldValues, setFieldValues, setGuideFieldId } = session;
  return (
    <div className="space-y-3 mt-4">
      {withFields &&
        myFields
          .filter((field) => !isSignatureFieldType(field.type))
          .map((field) => (
            <div key={field.id} data-sig-fill={field.id}>
              <Label htmlFor={field.id}>
                {field.label || getFieldLabel(field.type)}
                {isFieldRequired(field) ? " *" : ""}
              </Label>
              {field.type === "date" ? (
                <SignatureDateField
                  value={fieldValues[field.id] || ""}
                  label={field.label || getFieldLabel(field.type)}
                  required={isFieldRequired(field)}
                  className="h-10"
                  onChange={(value) => {
                    setFieldValues((values) => ({
                      ...values,
                      [field.id]: value,
                    }));
                    setGuideFieldId(field.id);
                  }}
                />
              ) : (
                <Input
                  id={field.id}
                  value={fieldValues[field.id] || ""}
                  onFocus={() => setGuideFieldId(field.id)}
                  {...fieldInputAttributes(field.type, fieldValues[field.id])
                    .attributes}
                  type={fieldInputAttributes(field.type, "").type}
                  onChange={(event) =>
                    setFieldValues((values) => ({
                      ...values,
                      [field.id]: sanitizeFieldInput(
                        field.type,
                        event.target.value,
                      ),
                    }))
                  }
                  onKeyDown={(event) => {
                    if (event.key !== "Enter") {
                      return;
                    }
                    event.preventDefault();
                    session.advanceFrom(fieldValues, field.id);
                  }}
                />
              )}
            </div>
          ))}
      {(session.hasSignatureFields
        ? session.signatureFields.map((field) => field.id)
        : [LEGACY_SIGNATURE]
      ).map((id) => (
        <Button
          key={id}
          type="button"
          data-sig-fill={id}
          variant="outline"
          onClick={() => session.openSignature(id)}
        >
          {fieldValues[id] ? "ערוך חתימה" : "פתח חתימה"}
        </Button>
      ))}
    </div>
  );
}
