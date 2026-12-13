import { AlertCircle, Loader2 } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useTenantPath } from "@/hooks/useTenantPath";
import { FacebookTableFormBody } from "./FacebookTableFormBody";
import { useCreateFacebookTable } from "./useCreateFacebookTable";
import { useFacebookTableForm } from "./useFacebookTableForm";
import type { FacebookTableVariant } from "./variants";

/** The props both Facebook table dialogs take. */
export interface FacebookTableDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  assignedClientIds?: Array<string>;
}

/**
 * Creates a Facebook ads report table from one typed and checked ad account,
 * without loading every account of the connection.
 */
export function FacebookAdsTableDialog({
  variant,
  open,
  onOpenChange,
  assignedClientIds,
}: FacebookTableDialogProps & { variant: FacebookTableVariant }) {
  const navigate = useNavigate();
  const { buildPath } = useTenantPath();
  const form = useFacebookTableForm(open, assignedClientIds);

  /** Clears the form and closes the dialog. */
  function handleClose() {
    form.reset();
    onOpenChange(false);
  }

  const { createMutation, handleSubmit } = useCreateFacebookTable(
    variant,
    form,
    handleClose,
    assignedClientIds,
  );

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent dir="rtl" className={variant.width}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {variant.titleIcons}
            {variant.title}
          </DialogTitle>
          <DialogDescription>{variant.description}</DialogDescription>
        </DialogHeader>

        {form.loadingIntegrations ? (
          <div className="flex justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin" />
          </div>
        ) : form.fbIntegrations.length === 0 ? (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              האינטגרציה עם פייסבוק לא מוגדרת. עבור ל
              <Button
                variant="link"
                className="h-auto p-0"
                onClick={() => {
                  handleClose();
                  navigate(buildPath("/integrations/facebook"));
                }}
              >
                הגדרות פייסבוק
              </Button>
            </AlertDescription>
          </Alert>
        ) : (
          <FacebookTableFormBody
            variant={variant}
            form={form}
            clientRequired={!!assignedClientIds}
            isPending={createMutation.isPending}
            onSubmit={handleSubmit}
            onCancel={handleClose}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
