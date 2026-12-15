import { useEffect, useRef, useState } from "react";
import {
  DEFAULT_SIGNATURE_EMAIL_COLORS,
  resolveSignatureEmailColors,
  type SignatureEmailColors,
} from "../../../../supabase/functions/_shared/signature-email-template.ts";
import {
  DEFAULT_EMAIL_SUBJECT,
  type SendMode,
  type SignatureEmailSettings,
  type TemplateEmails,
} from "./sendDialogTypes";

interface EmailDraftInput {
  open: boolean;
  mode: SendMode;
  emailSettings: SignatureEmailSettings | undefined;
  templateEmails: TemplateEmails | undefined;
  templateEmail: TemplateEmails[string] | undefined;
}

/** Subject, body and colors, filled once per opening from the saved settings. */
export function useEmailDraft({
  open,
  mode,
  emailSettings,
  templateEmails,
  templateEmail,
}: EmailDraftInput) {
  const [emailSubject, setEmailSubject] = useState(DEFAULT_EMAIL_SUBJECT);
  const [emailBody, setEmailBody] = useState("");
  const [emailColors, setEmailColors] = useState<SignatureEmailColors>(
    DEFAULT_SIGNATURE_EMAIL_COLORS,
  );
  const emailDraftReady = useRef(false);
  const colorsReady = useRef(false);

  useEffect(() => {
    if (!open) {
      emailDraftReady.current = false;
      colorsReady.current = false;
    }
  }, [open]);

  useEffect(() => {
    if (!open || emailDraftReady.current || emailSettings === undefined) {
      return;
    }
    if (mode === "template" && templateEmails === undefined) {
      return;
    }
    emailDraftReady.current = true;
    setEmailSubject(templateEmail?.subject?.trim() || DEFAULT_EMAIL_SUBJECT);
    setEmailBody(templateEmail?.body || "");
  }, [open, emailSettings, templateEmails, templateEmail, mode]);

  useEffect(() => {
    if (!open || colorsReady.current || emailSettings === undefined) {
      return;
    }
    colorsReady.current = true;
    setEmailColors(resolveSignatureEmailColors(emailSettings));
  }, [open, emailSettings]);

  return {
    emailSubject,
    setEmailSubject,
    emailBody,
    setEmailBody,
    emailColors,
    setEmailColors,
  };
}

export type EmailDraftState = ReturnType<typeof useEmailDraft>;
