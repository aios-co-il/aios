/** What came of asking to be assigned to a client that exists (request_client_access). */
export const CLIENT_ACCESS_OUTCOMES = [
  "sent",
  "already_pending",
  "no_match",
  "not_assignable",
  "too_many",
] as const;

export type ClientAccessOutcome = (typeof CLIENT_ACCESS_OUTCOMES)[number];

/** The question to a person whose new client exists out of their sight; it names nothing. */
export const CLIENT_ACCESS_QUESTION =
  "הלקוח כבר קיים בסוכנות שאין לך גישה אליה. לבקש שישייכו אותך אליו?";

/** What the requester is told; never anything about the client. */
export const CLIENT_ACCESS_REPLY: Record<ClientAccessOutcome, string> = {
  sent: "הבקשה נשלחה לבעלי הארגון. אחרי האישור הלקוח יופיע ברשימה שלך.",
  already_pending: "כבר יש בקשה פתוחה לשיוך ללקוח הזה, והיא מחכה לאישור.",
  no_match: "לא נמצא לקוח שצריך לבקש אליו שיוך.",
  not_assignable:
    "אי אפשר לשלוח את הבקשה מהמשתמש הזה. אפשר לפנות ישירות לבעל הארגון.",
  too_many: "נשלחו היום הרבה בקשות. אפשר לנסות שוב מחר.",
};

/** The outcome when the database sent one this code knows. */
export function asClientAccessOutcome(value: unknown): ClientAccessOutcome {
  const outcome = CLIENT_ACCESS_OUTCOMES.find((known) => known === value);
  if (!outcome) {
    throw new Error(`request_client_access answered ${String(value)}`);
  }
  return outcome;
}
