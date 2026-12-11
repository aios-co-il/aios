import { useEmailDraft } from "./useEmailDraft";
import { useEmailLogo } from "./useEmailLogo";
import { useFieldMapping } from "./useFieldMapping";
import { useRunSendAction } from "./useRunSendAction";
import { useSendDocumentData } from "./useSendDocumentData";
import { useSignatureEmailSettings } from "./useSignatureEmailSettings";
import { useSignerState } from "./useSignerState";
import type { SendSignatureDialogProps } from "./sendDialogTypes";

/** Everything the send dialog shows and does, for one document. */
export function useSendSignatureDialog(props: SendSignatureDialogProps) {
  const { open, document: doc, tenantId, defaultRecipient } = props;
  const mode = props.mode ?? (doc?.is_template ? "template" : "direct");

  const settings = useSignatureEmailSettings(open, tenantId, mode);
  const templateEmail = doc?.id ? settings.templateEmails?.[doc.id] : undefined;
  const data = useSendDocumentData(open, doc, mode);
  const signer = useSignerState({
    open,
    doc,
    defaultRecipient,
    existingRecipients: data.existingRecipients,
    loadingRecipients: data.loadingRecipients,
  });
  const logo = useEmailLogo({
    open,
    documentId: doc?.id,
    brandLogo: settings.brandLogo,
    savedLogo: settings.emailSettings?.logoUrl,
  });
  const fields = useFieldMapping(open, doc?.id, data.documentFields);
  const draft = useEmailDraft({
    open,
    mode,
    emailSettings: settings.emailSettings,
    templateEmails: settings.templateEmails,
    templateEmail,
  });

  const existingEmail = data.existingRecipients[0]?.email;
  const canAct = !!(
    doc &&
    !data.loadingRecipients &&
    signer.name.trim() &&
    (signer.email.trim() || signer.phone.trim())
  );
  const canEmail = !!(signer.email.trim() || existingEmail);
  const canWhatsApp = !!signer.phone.trim();

  const runAction = useRunSendAction({
    props,
    mode,
    signer,
    fields,
    draft,
    logoForSend: logo.logoForSend,
    existingEmail,
    canEmail,
    canWhatsApp,
  });

  return {
    mode,
    settings,
    documentFields: data.documentFields,
    signer,
    logo,
    fields,
    draft,
    canAct,
    canEmail,
    canWhatsApp,
    runAction,
  };
}

export type SendSignatureDialogModel = ReturnType<
  typeof useSendSignatureDialog
>;
