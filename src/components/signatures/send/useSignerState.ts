import { useEffect, useRef, useState } from "react";
import type { SigningLinkResult } from "@/lib/signatureSend";
import type { SignatureContactDetails } from "@/components/signatures/signatureContactUtils";
import type {
  SendAction,
  SendSignatureDialogDoc,
  SendSignatureDialogRecipient,
} from "./sendDialogTypes";

interface SignerStateInput {
  open: boolean;
  doc: SendSignatureDialogDoc | null;
  defaultRecipient?: SendSignatureDialogRecipient;
  existingRecipients: Array<{ name: string; email: string }>;
  loadingRecipients: boolean;
}

/** The signer's details and the links prepared for them, reset on close. */
export function useSignerState({
  open,
  doc,
  defaultRecipient,
  existingRecipients,
  loadingRecipients,
}: SignerStateInput) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState<SendAction | null>(null);
  const [links, setLinks] = useState<Array<SigningLinkResult>>([]);
  const [lastAction, setLastAction] = useState<SendAction | null>(null);
  const [picked, setPicked] = useState<SignatureContactDetails | null>(null);
  const initializedDocument = useRef<string | null>(null);
  const preparedDocument = useRef<string | null>(null);

  useEffect(() => {
    if (!open) {
      initializedDocument.current = null;
      preparedDocument.current = null;
      setLinks([]);
      setBusy(null);
      setLastAction(null);
      setPicked(null);
      return;
    }
    if (
      !doc?.id ||
      loadingRecipients ||
      initializedDocument.current === doc.id
    ) {
      return;
    }
    initializedDocument.current = doc.id;
    preparedDocument.current = null;
    const existing = existingRecipients[0];
    setName(defaultRecipient?.name || existing?.name || "");
    setEmail(defaultRecipient?.email || existing?.email || "");
    setPhone(defaultRecipient?.phone || "");
    setLinks([]);
    setLastAction(null);
  }, [
    open,
    doc?.id,
    defaultRecipient?.name,
    defaultRecipient?.email,
    defaultRecipient?.phone,
    existingRecipients,
    loadingRecipients,
  ]);

  function clearPrepared() {
    preparedDocument.current = null;
    setLinks([]);
    setLastAction(null);
  }

  return {
    name,
    setName,
    email,
    setEmail,
    phone,
    setPhone,
    busy,
    setBusy,
    links,
    setLinks,
    lastAction,
    setLastAction,
    picked,
    setPicked,
    preparedDocument,
    clearPrepared,
  };
}

export type SignerState = ReturnType<typeof useSignerState>;
