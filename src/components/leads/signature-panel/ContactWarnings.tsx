interface ContactWarningsProps {
  recipientEmail: string;
  phone?: string | null;
}

export function ContactWarnings({
  recipientEmail,
  phone,
}: ContactWarningsProps) {
  return (
    <>
      {!recipientEmail && !phone && (
        <p className="text-sm text-destructive">
          יש להוסיף אימייל או טלפון לליד לפני שליחה לחתימה.
        </p>
      )}
      {!recipientEmail && phone && (
        <p className="text-sm text-muted-foreground">
          אין אימייל לליד — השליחה תהיה בוואטסאפ בלבד.
        </p>
      )}
    </>
  );
}
