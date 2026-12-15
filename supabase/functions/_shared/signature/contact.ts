/** Contact details used to fill a document's fields and email placeholders. */
export type SignatureContact = {
  name?: string;
  email?: string;
  companyName?: string;
  firstName?: string;
  lastName?: string;
  phone?: string;
  address?: string;
  idNumber?: string;
};

/** The value a field's autofill source takes from the contact, if any. */
export function contactValue(
  contact: SignatureContact,
  source: string,
): string | undefined {
  const today = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Jerusalem",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(new Date());
  const values: Record<string, string | undefined> = {
    first_name: contact.firstName,
    last_name: contact.lastName,
    full_name:
      contact.name ||
      [contact.firstName, contact.lastName].filter(Boolean).join(" ") ||
      undefined,
    company_name: contact.companyName,
    phone: contact.phone,
    email: contact.email,
    address: contact.address,
    id_number: contact.idNumber,
    today,
  };
  return values[source];
}
