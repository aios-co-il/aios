// What the client card and the signatures screen send to start a signature
// from a template.

export interface SendSignatureFromTemplateBody {
  templateDocumentId: string;
  recipientName: string;
  recipientEmail: string;
  documentTitle?: string;
  baseUrl?: string;
  sendEmail?: boolean;
  contactDetails?: {
    companyName?: string;
    firstName?: string;
    lastName?: string;
    phone?: string;
    address?: string;
    idNumber?: string;
  };
  leadId?: string;
  clientId?: string;
  logoUrl?: string | null;
  emailSubject?: string | null;
  emailBody?: string | null;
  emailColors?: {
    headerColor?: string;
    headerText?: string;
    buttonColor?: string;
    buttonText?: string;
    pageBackground?: string;
    cardBackground?: string;
    textColor?: string;
  } | null;
  fieldMap?: Record<string, string> | null;
  fieldRequired?: Record<string, boolean> | null;
}
