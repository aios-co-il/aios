import { useMemo, useRef, useState } from "react";
import {
  isSignatureFieldType,
  isStampSignatureType,
  type DocumentField,
} from "@/components/signatures/signatureFieldTypes";
import { nextFieldToFill } from "@/lib/signatureFieldGuide";
import { scrollToSigningField } from "./scrollToSigningField";
import {
  describeSigningFields,
  recipientFields,
  signedValues,
} from "./signingFields";
import type { SigningOutcome, SigningRecipient } from "./signingTypes";
import { useSignatureDraft } from "./useSignatureDraft";
import { useSigningGuideStart } from "./useSigningGuideStart";

/** Everything the signer fills on the page: values, the guide to the next field, pages and the signature dialog. */
export function useSigningSession(
  recipient: SigningRecipient | null | undefined,
  token: string | undefined,
) {
  const [docContainerHeight, setDocContainerHeight] = useState(700);
  const [fieldValues, setFieldValues] = useState<Record<string, string>>({});
  const [outcome, setOutcome] = useState<SigningOutcome>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [numPages, setNumPages] = useState(1);
  const draft = useSignatureDraft();
  const [guideFieldId, setGuideFieldId] = useState<string | null>(null);
  const [guideStarted, setGuideStarted] = useState(false);
  const [showMissing, setShowMissing] = useState(false);
  const documentTop = useRef<HTMLDivElement>(null);

  const documentFields = recipient?.signature_documents?.document_fields;
  const recipientIndex = Math.max(0, (recipient?.sign_order ?? 1) - 1);
  const myFields = useMemo(
    () => recipientFields(documentFields, recipientIndex),
    [documentFields, recipientIndex],
  );
  const derived = describeSigningFields(
    recipient,
    myFields,
    fieldValues,
    currentPage,
  );
  const { stamp } = derived;
  const activeField = myFields.find(
    (field) => field.id === draft.activeSignatureId,
  );
  const editingStamp = isStampSignatureType(activeField?.type);
  const nextFill = nextFieldToFill(
    myFields,
    fieldValues,
    guideStarted ? guideFieldId : null,
  );

  function goToPage(page: number) {
    setCurrentPage(Math.max(1, Math.min(numPages, page)));
    documentTop.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function guideTo(id: string) {
    setGuideFieldId(id);
    setGuideStarted(true);
  }

  function openSignature(id: string) {
    draft.open(id, fieldValues[id] || "", stamp);
    guideTo(id);
  }

  function goToField(field: DocumentField) {
    guideTo(field.id);
    setCurrentPage(field.position.page ?? 1);
    if (isSignatureFieldType(field.type)) {
      draft.open(field.id, fieldValues[field.id] || "", stamp);
    } else {
      draft.setActiveSignatureId(null);
    }
    window.setTimeout(() => scrollToSigningField(field.id), 60);
  }

  /** Moves the guide to the next field after `afterId`, if any. */
  function advanceFrom(values: Record<string, string>, afterId: string | null) {
    const next = nextFieldToFill(myFields, values, afterId);
    if (next) {
      goToField(next);
    }
    return next;
  }

  useSigningGuideStart({
    recipient,
    token,
    myFields,
    fieldValues,
    reset: () => {
      setFieldValues(recipient?.field_values ?? {});
      setOutcome(null);
      draft.setActiveSignatureId(null);
      setShowMissing(false);
      setGuideStarted(false);
      setCurrentPage(1);
    },
    startAt: (first) => {
      setGuideFieldId(first.id);
      setCurrentPage(first.position.page ?? 1);
      window.setTimeout(() => scrollToSigningField(first.id), 120);
    },
  });

  function saveSignature() {
    const savedId = draft.activeSignatureId;
    const nextValues = savedId
      ? signedValues(draft, editingStamp, myFields, fieldValues)
      : null;
    if (!savedId || !nextValues) {
      return;
    }
    setFieldValues(nextValues);
    draft.setActiveSignatureId(null);
    if (!advanceFrom(nextValues, savedId)) {
      setGuideFieldId(null);
    }
  }

  return {
    ...derived,
    myFields,
    fieldValues,
    setFieldValues,
    outcome,
    setOutcome,
    currentPage,
    numPages,
    setNumPages,
    docContainerHeight,
    setDocContainerHeight,
    draft,
    editingStamp,
    guideFieldId,
    setGuideFieldId,
    guideTo,
    showMissing,
    setShowMissing,
    nextFill,
    documentTop,
    goToPage,
    goToField,
    advanceFrom,
    openSignature,
    saveSignature,
    goToNextFill: () => advanceFrom(fieldValues, guideFieldId),
  };
}

export type SigningSession = ReturnType<typeof useSigningSession>;
