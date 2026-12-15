/** The body of a send-signature-request call. */
export interface SendSignatureRequest {
  documentId: string;
  baseUrl?: string;
  sendEmail?: boolean;
  recipient?: {
    name: string;
    email: string;
    phone?: string;
  };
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
