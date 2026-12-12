import { SendSignatureDialog } from "@/components/signatures/SendSignatureDialog";
import { splitContactName } from "@/components/signatures/signatureContactUtils";
import type { LeadContact, SigningLink } from "./leadSignatureTypes";

interface SourceDoc {
  id: string;
  title: string;
  is_template: boolean | null;
}

interface LeadSignatureDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  sourceDoc: SourceDoc | undefined;
  tenantId: string | null | undefined;
  lead: LeadContact;
  recipientName: string;
  recipientEmail: string;
  documentTitle: string;
  onSent: (links: Array<SigningLink>) => void;
}

/** The shared send dialog, prefilled with the lead as the signer. */
export function LeadSignatureDialog({
  open,
  onOpenChange,
  sourceDoc,
  tenantId,
  lead,
  recipientName,
  recipientEmail,
  documentTitle,
  onSent,
}: LeadSignatureDialogProps) {
  const { firstName, lastName } = splitContactName(recipientName);
  return (
    <SendSignatureDialog
      open={open && !!sourceDoc}
      onOpenChange={onOpenChange}
      document={
        sourceDoc
          ? {
              id: sourceDoc.id,
              title: sourceDoc.title,
              is_template: !!sourceDoc.is_template,
            }
          : null
      }
      tenantId={tenantId}
      mode={sourceDoc?.is_template ? "template" : "direct"}
      leadId={lead.id}
      documentTitleOverride={documentTitle.trim() || undefined}
      defaultRecipient={{
        name: recipientName || "חותם",
        email: recipientEmail || undefined,
        phone: lead.phone || undefined,
        firstName,
        lastName: lastName || lead.company_name || undefined,
      }}
      onSuccess={(result) => onSent(result.signingLinks)}
    />
  );
}
