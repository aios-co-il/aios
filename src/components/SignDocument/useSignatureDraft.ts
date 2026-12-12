import { useState } from "react";

/** The signature dialog: which field it edits and the drawing and stamp details being drafted. */
export function useSignatureDraft() {
  const [activeSignatureId, setActiveSignatureId] = useState<string | null>(
    null,
  );
  const [draftSignature, setDraftSignature] = useState("");
  const [draftCompanyName, setDraftCompanyName] = useState("");
  const [draftCompanyId, setDraftCompanyId] = useState("");

  /** Opens the dialog on a field, prefilled with its drawing and the stamp details. */
  function open(
    id: string,
    signature: string,
    stamp: { name: string; companyId: string },
  ) {
    setDraftSignature(signature);
    setDraftCompanyName(stamp.name);
    setDraftCompanyId(stamp.companyId);
    setActiveSignatureId(id);
  }

  return {
    activeSignatureId,
    setActiveSignatureId,
    draftSignature,
    setDraftSignature,
    draftCompanyName,
    setDraftCompanyName,
    draftCompanyId,
    setDraftCompanyId,
    open,
  };
}

export type SignatureDraft = ReturnType<typeof useSignatureDraft>;
