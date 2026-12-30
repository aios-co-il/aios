import { AlertCircle, Check, CheckCheck, Clock } from "lucide-react";

/** What the provider reported about a sent message (chat_messages.raw_provider_data). */
export type DeliveryData = {
  delivery_status?: string;
  delivery_error?: {
    title?: string;
    message?: string;
    error_data?: { details?: string };
  };
  /** The gateway accepted the message and sends it on its line's turn. */
  paced?: boolean;
};

/**
 * The delivery mark of an outbound message. A message the provider accepted is
 * not necessarily a message that reached the recipient, so one without a report
 * shows nothing, or a clock while it waits for its line.
 */
export function DeliveryIndicator({
  providerData,
}: {
  providerData?: DeliveryData | null;
}) {
  const status = providerData?.delivery_status;
  if (!status) {
    return providerData?.paced ? (
      <Clock
        className="h-3 w-3 text-muted-foreground"
        aria-label="ממתינה לתור בקו"
      />
    ) : null;
  }
  if (status === "failed") {
    return <FailedMark error={providerData?.delivery_error} />;
  }
  if (status === "read") {
    return (
      <CheckCheck className="h-3.5 w-3.5 text-sky-500" aria-label="נקראה" />
    );
  }
  if (status === "delivered") {
    return (
      <CheckCheck className="h-3.5 w-3.5 text-gray-500" aria-label="נמסרה" />
    );
  }

  return <Check className="h-3.5 w-3.5 text-gray-500" aria-label="נשלחה" />;
}

function FailedMark({ error }: { error: DeliveryData["delivery_error"] }) {
  const reason =
    error?.error_data?.details ||
    error?.title ||
    error?.message ||
    "ההודעה לא נמסרה";

  return (
    <span
      className="flex items-center gap-0.5 text-red-600"
      title={`נכשלה: ${reason}`}
    >
      <AlertCircle className="h-3 w-3" />
      נכשלה
    </span>
  );
}
