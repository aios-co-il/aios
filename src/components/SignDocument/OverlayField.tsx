import {
  getFieldFontSizePx,
  getFieldLabel,
  isSignatureFieldType,
  isStampSignatureType,
  type DocumentField,
} from "@/components/signatures/signatureFieldTypes";
import { SignatureDateField } from "@/components/signatures/SignatureDateField";
import { isFieldRequired } from "@/lib/signatureFieldGuide";
import { OverlayInput } from "./OverlayInput";
import { SignatureOverlayButton } from "./SignatureOverlayButton";
import type { SigningSession } from "./useSigningSession";

/** One field placed on the document page: a signature box, a date picker or a text input. */
export function OverlayField({
  session,
  field,
}: {
  session: SigningSession;
  field: DocumentField;
}) {
  if (isSignatureFieldType(field.type)) {
    return (
      <SignatureOverlayButton
        session={session}
        id={field.id}
        position={field.position}
        withStamp={isStampSignatureType(field.type)}
        label={getFieldLabel(field.type)}
      />
    );
  }
  const { fieldValues, guideFieldId } = session;
  const fontSize = getFieldFontSizePx(
    field.position,
    session.docContainerHeight,
  );
  return (
    <div
      data-sig-fill={field.id}
      className={`absolute ${guideFieldId === field.id ? "z-20 ring-2 ring-primary ring-offset-1 rounded-sm" : ""}`}
      style={{
        left: `${field.position.x}%`,
        top: `${field.position.y}%`,
        width: `${field.position.width}%`,
        height: `${field.position.height}%`,
      }}
    >
      {field.type === "date" ? (
        <SignatureDateField
          value={fieldValues[field.id] ?? ""}
          label={field.label || getFieldLabel(field.type)}
          required={isFieldRequired(field)}
          fontSize={fontSize}
          onChange={(value) => {
            session.setFieldValues((values) => ({
              ...values,
              [field.id]: value,
            }));
            session.guideTo(field.id);
          }}
          onCommit={() =>
            session.advanceFrom(
              { ...fieldValues, [field.id]: "filled" },
              field.id,
            )
          }
        />
      ) : (
        <OverlayInput session={session} field={field} fontSize={fontSize} />
      )}
    </div>
  );
}
