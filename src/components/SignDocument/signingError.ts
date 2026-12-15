/** Throws the signer-facing Hebrew message for a failed submit-signature call; returns when the call succeeded. */
export async function signingError(
  data: { error?: string } | null,
  error: Error | null,
) {
  let message = data?.error;
  // Function errors carry the validation response in their Response context.
  const context = (error as { context?: Response } | null)?.context;
  if (!message && context) {
    message = (
      await context
        .clone()
        .json()
        .catch(() => ({}))
    ).error;
  }
  const labels: Record<string, string> = {
    document_not_signable:
      "המסמך בוטל או שאינו זמין עוד לחתימה. רענן את העמוד.",
    missing_required_field: "יש למלא את כל שדות החובה במסמך.",
    invalid_field_value: "אחד השדות מולא בפורמט שגוי. בדוק את השדות המסומנים.",
    missing_stamp_details: "יש לאשר שם חברה וח.פ / ת.ז בחותמת.",
    invalid_signature: "נא לצייר חתימה לפני האישור.",
    not_found_or_already_signed:
      "הקישור כבר טופל או שאינו תקין. רענן את העמוד.",
    not_found_or_already_processed:
      "הקישור כבר טופל או שאינו תקין. רענן את העמוד.",
  };
  if (message || error) {
    throw new Error(
      labels[message ?? ""] || message || error?.message || "הפעולה נכשלה",
    );
  }
}
