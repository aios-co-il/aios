import { toast } from "sonner";
import { sendSignatureDocument } from "@/lib/signatureSend";
import { copySigningUrl } from "@/lib/signatureShare";
import { announceSendResult } from "./announceSendResult";
import { sendActionProblem, signingEmailFor } from "./sendActionChecks";
import type {
  SendAction,
  SendMode,
  SendSignatureDialogProps,
} from "./sendDialogTypes";
import type { SignerState } from "./useSignerState";
import type { FieldMappingState } from "./useFieldMapping";
import type { EmailDraftState } from "./useEmailDraft";

interface RunSendActionInput {
  props: SendSignatureDialogProps;
  mode: SendMode;
  signer: SignerState;
  fields: FieldMappingState;
  draft: EmailDraftState;
  logoForSend: () => string | null | undefined;
  existingEmail: string | undefined;
  canEmail: boolean;
  canWhatsApp: boolean;
}

/** Prepares the signing link and copies it, emails it or opens WhatsApp. */
export function useRunSendAction(input: RunSendActionInput) {
  const { props, mode, signer, fields, draft } = input;
  const { document: doc, tenantId, defaultRecipient } = props;

  return async (action: SendAction) => {
    if (!doc) {
      return;
    }
    const { name, email, phone, picked, preparedDocument } = signer;
    const problem = sendActionProblem({
      action,
      name,
      email,
      phone,
      canEmail: input.canEmail,
      canWhatsApp: input.canWhatsApp,
    });
    if (problem) {
      toast.error(problem);
      return;
    }

    // Reserve the window during the click; mobile browsers block windows opened after network work.
    const whatsappWindow =
      action === "whatsapp" ? window.open("about:blank", "_blank") : null;
    if (whatsappWindow) {
      whatsappWindow.opener = null;
    }
    signer.setBusy(action);
    try {
      const preparation = sendSignatureDocument({
        documentId: preparedDocument.current || doc.id,
        documentTitle: doc.title,
        isTemplate: doc.is_template,
        mode: preparedDocument.current ? "direct" : mode,
        sendEmail: action === "email",
        tenantId,
        recipient: {
          name: name.trim(),
          email: signingEmailFor(doc.id, email, input.existingEmail),
          phone: phone.trim() || undefined,
        },
        contactDetails: {
          firstName: picked?.firstName || defaultRecipient?.firstName,
          lastName: picked?.lastName || defaultRecipient?.lastName,
          phone: phone.trim() || undefined,
          companyName: picked?.companyName,
          address: picked?.address,
          idNumber: picked?.idNumber,
        },
        fieldMap: fields.fieldMap,
        fieldRequired: fields.fieldRequired,
        leadId: picked?.leadId || props.leadId,
        clientId: picked?.clientId || props.clientId,
        documentTitleOverride: props.documentTitleOverride,
        logoUrl: input.logoForSend(),
        emailSubject: draft.emailSubject,
        emailBody: draft.emailBody,
        emailColors: draft.emailColors,
      });

      // Start clipboard work in the original user gesture, before awaiting the server.
      const copying =
        action === "copy"
          ? copySigningUrl(
              preparation.then((result) => {
                if (!result.signingLinks[0]?.url) {
                  throw new Error("לא נוצר קישור לחתימה");
                }
                return result.signingLinks[0].url;
              }),
            ).then(
              () => true,
              () => false,
            )
          : null;
      const result = await preparation;
      if (!result.signingLinks.length) {
        throw new Error("לא נוצר קישור לחתימה");
      }
      preparedDocument.current = result.documentId;
      signer.setLinks(result.signingLinks);
      signer.setLastAction(action);
      announceSendResult({
        action,
        copied: copying ? await copying : false,
        emailSent: result.emailSent,
        link: result.signingLinks[0],
        phone,
        documentTitle: props.documentTitleOverride || doc.title,
        whatsappWindow,
      });
      props.onSuccess?.({
        signingLinks: result.signingLinks,
        documentId: result.documentId,
      });
    } catch (err) {
      whatsappWindow?.close();
      toast.error(err instanceof Error ? err.message : "שגיאה בשליחה");
    } finally {
      signer.setBusy(null);
    }
  };
}
