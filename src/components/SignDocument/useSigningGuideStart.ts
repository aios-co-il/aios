import { useEffect, useRef } from "react";
import type { DocumentField } from "@/components/signatures/signatureFieldTypes";
import { nextFieldToFill } from "@/lib/signatureFieldGuide";
import type { SigningRecipient } from "./signingTypes";

interface GuideStartInput {
  recipient: SigningRecipient | null | undefined;
  token: string | undefined;
  myFields: Array<DocumentField>;
  fieldValues: Record<string, string>;
  /** Loads the signer's saved values and clears the page, once per link. */
  reset: () => void;
  /** Points the guide at the first field to fill, once per link. */
  startAt: (first: DocumentField) => void;
}

/** Once per signing link: reset the page from the loaded signer, then guide to the first field. */
export function useSigningGuideStart({
  recipient,
  token,
  myFields,
  fieldValues,
  reset,
  startAt,
}: GuideStartInput) {
  const initializedToken = useRef<string | null>(null);
  const guidedToken = useRef<string | null>(null);

  useEffect(() => {
    if (!recipient || initializedToken.current === token) {
      return;
    }
    initializedToken.current = token ?? null;
    guidedToken.current = null;
    reset();
    // reset only runs when the recipient or link changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recipient, token]);

  useEffect(() => {
    if (!recipient || !myFields.length || guidedToken.current === token) {
      return;
    }
    const first = nextFieldToFill(myFields, fieldValues);
    guidedToken.current = token ?? null;
    if (!first) {
      return;
    }
    startAt(first);
    // startAt only runs when the fields or values change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recipient, token, myFields, fieldValues]);
}
