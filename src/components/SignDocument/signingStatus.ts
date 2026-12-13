import type { SigningOutcome, SigningRecipient } from "./signingTypes";

/** "signed" or "declined" once this signer answered, here or earlier. */
export function signingTerminal(
  outcome: SigningOutcome,
  recipient: SigningRecipient | null | undefined,
): SigningOutcome {
  return (
    outcome ||
    (recipient?.status === "signed"
      ? "signed"
      : recipient?.status === "declined"
        ? "declined"
        : null)
  );
}

/** The title and message of the card shown instead of the document. */
export function signingStatusText(
  isError: boolean,
  error: unknown,
  recipient: SigningRecipient | null | undefined,
  terminal: SigningOutcome,
) {
  const doc = recipient?.signature_documents;
  const title = isError
    ? "שגיאה בטעינת המסמך"
    : !recipient
      ? "קישור לא תקין"
      : terminal === "signed"
        ? "תודה!"
        : terminal === "declined"
          ? "הסירוב נשמר"
          : "המסמך אינו זמין לחתימה";
  const message = isError
    ? (error as Error)?.message
    : !recipient
      ? "הקישור לחתימה אינו תקין או שפג תוקפו."
      : terminal === "signed"
        ? "החתימה נשמרה בהצלחה."
        : terminal === "declined"
          ? "סירבת לחתום על המסמך."
          : doc?.status === "cancelled"
            ? "המסמך בוטל."
            : "פנה לשולח לקבלת קישור מעודכן.";
  return { title, message };
}
