import { Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { OnboardingLinkButton } from "@/components/onboarding/OnboardingLinkButton";

/** The dialog title with the onboarding link and optional duplicate buttons. */
export function EditClientHeader({
  clientId,
  clientName,
  onDuplicate,
}: {
  clientId: string;
  clientName: string;
  onDuplicate?: () => void;
}) {
  return (
    <DialogHeader>
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1">
          <DialogTitle>עריכת לקוח: {clientName}</DialogTitle>
          <DialogDescription>
            עדכן את פרטי הלקוח, צפה במשימות והוסף הערות
          </DialogDescription>
        </div>
        <OnboardingLinkButton clientId={clientId} />
        {onDuplicate && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onDuplicate}
            className="gap-2 shrink-0"
          >
            <Copy className="h-4 w-4" />
            שכפל לקוח
          </Button>
        )}
      </div>
    </DialogHeader>
  );
}
