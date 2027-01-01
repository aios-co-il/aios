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
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { CLIENT_ACCESS_QUESTION } from "@functions/_shared/client-access/outcome";
import type { SimilarClients } from "./findSimilarClients";

/** What the check before opening a client found; "failed" when it could not run. */
export type SimilarClientsWarning = SimilarClients | "failed";

/**
 * Asks whether to open a client that looks like one the organization already
 * has. For one the user may not see, it offers to ask for access to it instead.
 */
export function SimilarClientsDialog({
  warning,
  onCancel,
  onConfirm,
  onRequestAccess,
  requesting,
}: {
  warning: SimilarClientsWarning | null;
  onCancel: () => void;
  onConfirm: () => void;
  onRequestAccess: () => void;
  requesting: boolean;
}) {
  const hidden = warning !== null && warning !== "failed" && warning.hidden;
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
          <AlertDialogAction
            onClick={onConfirm}
            disabled={requesting}
            className={cn(hidden && buttonVariants({ variant: "outline" }))}
          >
            לפתוח בכל זאת
          </AlertDialogAction>
          {hidden && (
            <Button onClick={onRequestAccess} disabled={requesting}>
              {requesting ? "שולח בקשה…" : "לבקש שיוך"}
            </Button>
          )}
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
      {warning.hidden && <p>{CLIENT_ACCESS_QUESTION}</p>}
    </>
  );
}
