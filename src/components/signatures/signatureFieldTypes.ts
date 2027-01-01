import {
  getFieldLabel,
  type DocumentField,
  type SignatureFieldType,
  type SignaturePosition,
} from "../../../supabase/functions/_shared/signature/field-types.ts";

export {
  createDocumentField,
  getDefaultFieldSize,
  getFieldLabel,
  isSignatureFieldType,
  SIGNATURE_FIELD_OPTIONS,
  type DocumentField,
  type SignatureFieldType,
} from "../../../supabase/functions/_shared/signature/field-types.ts";

export function isStampSignatureType(type: string | undefined | null): boolean {
  return type === "signature_stamp";
}

/** Placement UI label — generic fields stay untitled on the signed PDF form. */
export function getFieldPlacerLabel(type: SignatureFieldType): string {
  if (type === "text") {
    return "מילוי";
  }
  return getFieldLabel(type);
}

/** Font size in px scaled to field box height (% of document). */
export function getFieldFontSizePx(
  position: SignaturePosition,
  containerHeightPx?: number,
): number {
  const boxHeightPx = containerHeightPx
    ? (position.height / 100) * containerHeightPx
    : position.height * 8;
  return Math.round(Math.max(6, Math.min(28, boxHeightPx * 0.55)));
}

export function parseDocumentFields(raw: unknown): Array<DocumentField> {
  if (!Array.isArray(raw)) {
    return [];
  }
  return raw.filter(
    (f) => f && typeof f === "object" && f.type && f.position,
  ) as Array<DocumentField>;
}
