import {
  type DocumentField,
  isSignatureFieldType,
  parseDocumentFields,
} from "@/components/signatures/signatureFieldTypes";
import { applySignatureStamp, getSignatureStamp } from "@/lib/signatureStamp";
import { missingRequiredForSubmit } from "@/lib/signatureFieldGuide";
import { LEGACY_SIGNATURE, type SigningRecipient } from "./signingTypes";

/** This signer's fields: those whose recipient_index matches their sign order. */
export function recipientFields(
  documentFields: unknown,
  recipientIndex: number,
) {
  return parseDocumentFields(documentFields).filter(
    (field) => (field.recipient_index ?? 0) === recipientIndex,
  );
}

/** What the page derives from the signer's fields, values and current page. */
export function describeSigningFields(
  recipient: SigningRecipient | null | undefined,
  myFields: ReturnType<typeof recipientFields>,
  fieldValues: Record<string, string>,
  currentPage: number,
) {
  const signatureFields = myFields.filter((field) =>
    isSignatureFieldType(field.type),
  );
  const hasSignatureFields = signatureFields.length > 0;
  const signaturePosition = recipient?.signature_position;
  const stamp = getSignatureStamp(
    myFields,
    fieldValues,
    recipient?.business_stamp,
  );
  return {
    pageFields: myFields.filter(
      (field) => (field.position.page ?? 1) === currentPage,
    ),
    signatureFields,
    hasSignatureFields,
    signaturePosition,
    legacyOnCurrentPage:
      !hasSignatureFields &&
      (!signaturePosition || (signaturePosition.page ?? 1) === currentPage),
    stamp,
    missingRequired: missingRequiredForSubmit(myFields, fieldValues, stamp),
    primarySignature:
      signatureFields.map((field) => fieldValues[field.id]).find(Boolean) ||
      fieldValues[LEGACY_SIGNATURE] ||
      "",
  };
}

/** The field values with the drafted signature saved (and the stamp details, for a stamped one); null while the draft is incomplete. */
export function signedValues(
  draft: {
    activeSignatureId: string | null;
    draftSignature: string;
    draftCompanyName: string;
    draftCompanyId: string;
  },
  editingStamp: boolean,
  myFields: Array<DocumentField>,
  fieldValues: Record<string, string>,
): Record<string, string> | null {
  const {
    activeSignatureId,
    draftSignature,
    draftCompanyName,
    draftCompanyId,
  } = draft;
  if (!activeSignatureId || !draftSignature) {
    return null;
  }
  if (editingStamp && (!draftCompanyName.trim() || !draftCompanyId.trim())) {
    return null;
  }
  const nextValues = editingStamp
    ? applySignatureStamp(
        myFields,
        fieldValues,
        draftCompanyName,
        draftCompanyId,
      )
    : { ...fieldValues };
  nextValues[activeSignatureId] = draftSignature;
  return nextValues;
}
