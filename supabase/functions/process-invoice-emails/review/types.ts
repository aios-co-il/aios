/** A supplier the review can match an email or extracted name to. */
export type Supplier = { id: string; name: string; email: string | null };

/** The sender and subject of one message, shared by all its rows. */
export type MessageInfo = {
  messageId: string;
  subject: string;
  from: string;
  fromEmail: string;
  date: string;
};

/** One row of the review answer: a suggested invoice, a skipped message or an error. */
export type ReviewRow = Record<string, unknown> & { messageId: string };
