import { CheckCircle2, Loader2 } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { accountStatusLabel } from "./adAccount";
import type { FacebookTableForm } from "./useFacebookTableForm";
import type { FacebookTableVariant } from "./variants";

interface Props {
  variant: FacebookTableVariant;
  form: FacebookTableForm;
}

/** The ad account id input, its check button and the check's result. */
export function AdAccountField({ variant, form }: Props) {
  const { validatedAccount, validationError } = form;
  const inputId = `${variant.idPrefix}ad-account-id`;
  return (
    <div className="space-y-2">
      <Label htmlFor={inputId}>מזהה חשבון מודעות</Label>
      <div className="flex gap-2">
        <Input
          id={inputId}
          dir="ltr"
          value={form.adAccountInput}
          onChange={(event) => {
            form.setAdAccountInput(event.target.value);
            form.setValidatedAccount(null);
            form.setValidationError("");
          }}
          placeholder="act_123456789 או 123456789"
        />
        <Button
          type="button"
          variant="outline"
          onClick={form.validateAccount}
          disabled={form.isValidating || !form.selectedIntegrationId}
        >
          {form.isValidating ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            "בדוק חשבון"
          )}
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">
        ניתן להדביק את המזהה עם או בלי התחילית act_.
      </p>
      {validationError && (
        <Alert variant="destructive">
          <AlertDescription>{validationError}</AlertDescription>
        </Alert>
      )}
      {validatedAccount && (
        <Alert>
          <CheckCircle2 className="h-4 w-4 text-green-600" />
          <AlertDescription>
            <div className="font-medium">{validatedAccount.name}</div>
            <div className="text-xs text-muted-foreground" dir="ltr">
              {validatedAccount.id} · {variant.currencyText(validatedAccount)}
            </div>
            <div className="text-xs text-muted-foreground">
              {accountStatusLabel(validatedAccount.account_status)}
            </div>
            {validatedAccount.business_name && (
              <div className="text-xs text-muted-foreground">
                Business Manager: {validatedAccount.business_name}
              </div>
            )}
          </AlertDescription>
        </Alert>
      )}
    </div>
  );
}
