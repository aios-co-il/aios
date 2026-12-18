import type { SignatureContactDetails } from "../signatureContactUtils";

/** Which list the picker shows. */
export type EntityType = "lead" | "client";

/** One pickable contact, keyed by its source row. */
export interface ContactOption extends SignatureContactDetails {
  key: string;
}

/** A client's extra contact, as read from client_contacts. */
export type ClientContactRow = {
  id: string;
  contact_name: string;
  email: string | null;
  phone: string | null;
  role: string | null;
};
