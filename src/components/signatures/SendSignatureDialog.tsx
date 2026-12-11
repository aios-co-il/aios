import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { SignatureEmailPreview } from "@/components/signatures/SignatureEmailPreview";
import { EmailSettingsCard } from "./send/EmailSettingsCard";
import { FieldMappingSection } from "./send/FieldMappingSection";
import { SendActionButtons } from "./send/SendActionButtons";
import { SignerDetailsSection } from "./send/SignerDetailsSection";
import { SigningLinksPanel } from "./send/SigningLinksPanel";
import { useSendSignatureDialog } from "./send/useSendSignatureDialog";
import type { SendSignatureDialogProps } from "./send/sendDialogTypes";

export type {
  SendSignatureDialogDoc,
  SendSignatureDialogProps,
  SendSignatureDialogRecipient,
} from "./send/sendDialogTypes";

export function SendSignatureDialog(props: SendSignatureDialogProps) {
  const { open, onOpenChange, document: doc, tenantId } = props;
  const model = useSendSignatureDialog(props);
  const { signer, draft, documentFields } = model;
  const { picked, phone } = signer;
  const titleForMessage = props.documentTitleOverride || doc?.title;
  const firstName = picked?.firstName || props.defaultRecipient?.firstName;
  const lastName = picked?.lastName || props.defaultRecipient?.lastName;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="!flex !flex-col !gap-4 w-[calc(100vw-2rem)] max-w-5xl max-h-[90vh] overflow-hidden p-4 sm:p-6"
        dir="rtl"
      >
        <DialogHeader className="min-w-0 shrink-0 pr-6">
          <DialogTitle className="truncate text-base sm:text-lg">
            שליחה לחתימה — {doc?.title}
          </DialogTitle>
        </DialogHeader>

        <div className="min-w-0 flex-1 overflow-y-auto overflow-x-hidden">
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
            <div className="min-w-0 space-y-4">
              <SignerDetailsSection signer={signer} tenantId={tenantId} />
              {documentFields.length > 0 && (
                <FieldMappingSection
                  documentFields={documentFields}
                  fields={model.fields}
                  disabled={!!signer.busy}
                />
              )}
              <EmailSettingsCard
                model={model}
                tenantId={tenantId}
                documentId={doc?.id}
              />
              <SendActionButtons
                busy={signer.busy}
                lastAction={signer.lastAction}
                canAct={model.canAct}
                canEmail={model.canEmail}
                canWhatsApp={model.canWhatsApp}
                onAction={model.runAction}
              />
              {signer.links.length > 0 && (
                <SigningLinksPanel
                  links={signer.links}
                  phone={phone}
                  documentTitle={doc?.title}
                  messageTitle={titleForMessage}
                />
              )}
            </div>
            <div className="min-w-0 lg:sticky lg:top-0">
              <SignatureEmailPreview
                colors={draft.emailColors}
                logoUrl={model.logo.logoUrl}
                subject={draft.emailSubject}
                body={draft.emailBody}
                vars={{
                  name: signer.name.trim() || picked?.name,
                  title: titleForMessage,
                  sender: "השולח",
                  first_name: firstName,
                  last_name: lastName,
                  company: picked?.companyName,
                  phone: phone.trim() || picked?.phone,
                  email: signer.email.trim() || picked?.email,
                  address: picked?.address,
                  id_number: picked?.idNumber,
                }}
              />
            </div>
          </div>
        </div>

        <Button
          type="button"
          variant="ghost"
          className="w-full shrink-0"
          onClick={() => onOpenChange(false)}
        >
          סגור
        </Button>
      </DialogContent>
    </Dialog>
  );
}
