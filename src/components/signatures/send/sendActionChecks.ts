import type { SendAction } from "./sendDialogTypes";

interface SendActionInput {
  action: SendAction;
  name: string;
  email: string;
  phone: string;
  canEmail: boolean;
  canWhatsApp: boolean;
}

/** Why the action cannot run yet, or null when it can. */
export function sendActionProblem({
  action,
  name,
  email,
  phone,
  canEmail,
  canWhatsApp,
}: SendActionInput): string | null {
  if (!name.trim()) {
    return "הזן שם חותם";
  }
  if (!email.trim() && !phone.trim()) {
    return "הזן אימייל או טלפון";
  }
  if (action === "email" && !canEmail) {
    return "הזן אימייל לשליחה";
  }
  if (action === "whatsapp" && !canWhatsApp) {
    return "הזן טלפון לוואטסאפ";
  }
  return null;
}

/** The address the signing link is issued to; a placeholder when none is known. */
export function signingEmailFor(
  documentId: string,
  email: string,
  existingEmail: string | undefined,
): string {
  return (
    email.trim() ||
    existingEmail ||
    `${documentId.replace(/-/g, "").slice(0, 12)}@sign.aios.local`
  );
}
