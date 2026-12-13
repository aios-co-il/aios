interface RecipientSummaryProps {
  recipientName: string;
  recipientEmail: string;
  phone?: string | null;
}

export function RecipientSummary({
  recipientName,
  recipientEmail,
  phone,
}: RecipientSummaryProps) {
  return (
    <div className="rounded-lg border bg-card p-3 text-sm space-y-1">
      <p>
        <span className="text-muted-foreground">חותם:</span>{" "}
        {recipientName || "—"}
      </p>
      <p dir="ltr" className="text-left">
        <span className="text-muted-foreground" dir="rtl">
          אימייל:
        </span>{" "}
        {recipientEmail || "—"}
      </p>
      {phone && (
        <p>
          <span className="text-muted-foreground">טלפון:</span> {phone}
        </p>
      )}
    </div>
  );
}
