import type { SigningLinkResult } from "@/lib/signatureSend";
import type { SignatureEmailColors } from "../../../../supabase/functions/_shared/signature-email-template.ts";

export interface SendSignatureDialogDoc {
  id: string;
  title: string;
  is_template?: boolean;
}

export interface SendSignatureDialogRecipient {
  name?: string;
  email?: string;
  phone?: string;
  firstName?: string;
  lastName?: string;
}

export interface SendSignatureDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  document: SendSignatureDialogDoc | null;
  tenantId?: string | null;
  defaultRecipient?: SendSignatureDialogRecipient;
  mode?: "direct" | "template";
  leadId?: string;
  clientId?: string;
  documentTitleOverride?: string;
  onSuccess?: (result: {
    signingLinks: Array<SigningLinkResult>;
    documentId: string;
  }) => void;
}

/** Three independent actions — none depends on the others. */
export type SendAction = "copy" | "email" | "whatsapp";

export type SendMode = "direct" | "template";

export type SignatureEmailSettings =
  ({ logoUrl?: string | null } & Partial<SignatureEmailColors>) | null;

export type TemplateEmails = Record<
  string,
  {
    logoUrl?: string | null;
    subject?: string | null;
    body?: string | null;
  }
>;

export const DEFAULT_EMAIL_SUBJECT = "בקשה לחתימה: {{title}}";
