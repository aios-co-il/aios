/** Edits to the placed fields: each returns the new list for onFieldsChange. */
import { isFieldRequired } from "@/lib/signatureFieldGuide";
import type { DocumentField } from "../signatureFieldTypes";
import type { SignaturePosition } from "./fieldGeometry";

/** Applies `patch` to the field with `id`. */
export function patchField(
  fields: Array<DocumentField>,
  id: string,
  patch: Partial<DocumentField>,
): Array<DocumentField> {
  return fields.map((f) => (f.id === id ? { ...f, ...patch } : f));
}

/** Flips whether the field with `id` must be filled. */
export function toggleFieldRequired(
  fields: Array<DocumentField>,
  id: string,
): Array<DocumentField> {
  return fields.map((f) =>
    f.id === id ? { ...f, required: !isFieldRequired(f) } : f,
  );
}

/** Moves or resizes the field with `id` to what `place` gives for its position. */
export function repositionField(
  fields: Array<DocumentField>,
  id: string | null,
  place: (position: SignaturePosition) => Partial<SignaturePosition>,
): Array<DocumentField> {
  return fields.map((f) =>
    f.id === id
      ? { ...f, position: { ...f.position, ...place(f.position) } }
      : f,
  );
}

/** Drops the field with `id`. */
export function removeFieldFrom(
  fields: Array<DocumentField>,
  id: string,
): Array<DocumentField> {
  return fields.filter((f) => f.id !== id);
}
