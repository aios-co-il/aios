import { Loader2, ShieldCheck } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import type { ManualConnect } from "./useManualConnect";
import type { MetaConfig } from "./types";

type Props = { manual: ManualConnect; config: MetaConfig | undefined };

/** Step 3: sync accounts and numbers, and what Meta said when discovery fell short. */
export function ManualSync({ manual, config }: Props) {
  const { loadAssetsMutation, manualToken, discoveryLimited, discovery } =
    manual;
  return (
    <>
      <Button
        variant="secondary"
        onClick={() => loadAssetsMutation.mutate()}
        disabled={
          (!manualToken.trim() && !config?.has_saved_token) ||
          loadAssetsMutation.isPending
        }
      >
        {loadAssetsMutation.isPending && (
          <Loader2 className="ml-2 h-4 w-4 animate-spin" />
        )}
        3. סנכרון חשבונות ומספרים
      </Button>

      {discoveryLimited && (
        <Alert className="border-amber-500/40">
          <ShieldCheck className="h-4 w-4" />
          <AlertTitle>
            המספרים הקיימים מוצגים, אך גילוי חשבונות חדשים מוגבל
          </AlertTitle>
          <AlertDescription>
            האסימון השמור חסר <code>business_management</code>. צרו פעם אחת
            אסימון חדש לאותו System User עם שלוש ההרשאות, הדביקו אותו כאן ולחצו
            שוב על סנכרון. לאחר מכן כל WABA ומספר שיוקצו למשתמש יתגלו בלי ליצור
            אסימון נוסף.
          </AlertDescription>
        </Alert>
      )}

      {discovery != null && (
        <div className="space-y-2">
          <Label className="text-xs text-muted-foreground">
            מה Meta החזירה בכל ניסיון איתור
          </Label>
          <pre
            dir="ltr"
            className="max-h-64 overflow-auto rounded-md bg-muted p-3 text-left font-mono text-[11px]"
          >
            {JSON.stringify(discovery, null, 2)}
          </pre>
        </div>
      )}
    </>
  );
}
