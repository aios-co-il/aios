import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import type { SimilarClients } from "./findSimilarClients";

/** What the check before opening a client found; "failed" when it could not run. */
export type SimilarClientsWarning = SimilarClients | "failed";

/** Asks whether to open a client that looks like one the organization already has. */
export function SimilarClientsDialog({
  warning,
  onCancel,
  onConfirm,
}: {
  warning: SimilarClientsWarning | null;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <AlertDialog
      open={warning !== null}
      onOpenChange={(open) => !open && onCancel()}
    >
      <AlertDialogContent dir="rtl">
        <AlertDialogHeader className="text-right sm:text-right">
          <AlertDialogTitle>
            {warning === "failed"
              ? "לא הצלחנו לבדוק אם הלקוח כבר קיים"
              : "נראה שהלקוח כבר קיים"}
          </AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="space-y-2">
              {warning && <WarningDetails warning={warning} />}
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="gap-2 sm:justify-start sm:space-x-0">
          <AlertDialogCancel>חזרה לטופס</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm}>
            לפתוח בכל זאת
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function WarningDetails({ warning }: { warning: SimilarClientsWarning }) {
  if (warning === "failed") {
    return <p>כדאי לחפש אותו ברשימת הלקוחות לפני שפותחים.</p>;
  }
  return (
    <>
      {warning.clients.length > 0 && (
        <>
          <p>לקוחות עם אותו שם, טלפון או אימייל:</p>
          <ul className="max-h-48 list-disc overflow-y-auto pr-5">
            {warning.clients.map((client) => (
              <li key={client.id}>
                {client.name}
                {client.agency_name && ` (${client.agency_name})`}
              </li>
            ))}
          </ul>
        </>
      )}
      {warning.hidden && (
        <p>
          קיים בארגון לקוח דומה שאין לך הרשאה לראות. אפשר לבקש ממנהל הצוות או
          מבעל הארגון לשייך אותו אליך, במקום לפתוח אותו שוב.
        </p>
      )}
    </>
  );
}
