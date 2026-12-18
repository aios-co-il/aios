/* eslint-disable @typescript-eslint/no-explicit-any -- client rows come untyped from several lists */

export interface EditClientDialogProps {
  client: any;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDuplicate?: () => void;
  financeExpenseMonth?: string;
}

export interface ClientContact {
  id?: string;
  contact_name: string;
  phone: string;
  email: string;
  role: string;
  is_primary: boolean;
}

export type NewContact = Omit<ClientContact, "id" | "is_primary">;

/** One person the meeting invitation can go to. */
export interface MeetingContact {
  email: string | null;
  name: string;
  source: string;
}

/** One expense row shown under the finance fields. */
export interface ClientExpense {
  id: string;
  amount: number | null;
  category: string | null;
  notes: string | null;
  date: string;
  _auto?: boolean;
}
