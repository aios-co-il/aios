/** The email recipient kinds an email step can send to, and their defaults. */
export type EmailRecipient =
  | { type: "email_field"; field: string }
  | { type: "email_manual"; email: string }
  | { type: "contact_lookup"; entity: "lead" | "client"; id: string };

export const EMAIL_RECIPIENT_TYPE_LABELS: Record<
  EmailRecipient["type"],
  string
> = {
  email_field: "אימייל – שדה דינמי",
  email_manual: "אימייל – ידני",
  contact_lookup: "איש קשר מה-CRM",
};

/** A fresh recipient of the type: the email field, an empty address or no lead yet. */
export function defaultEmailRecipient(
  type: EmailRecipient["type"],
): EmailRecipient {
  switch (type) {
    case "email_field":
      return { type, field: "email" };
    case "email_manual":
      return { type, email: "" };
    case "contact_lookup":
      return { type, entity: "lead", id: "" };
  }
}

export type FieldOption = { key: string; label: string };
