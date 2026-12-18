import { Loader2 } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { LineActions } from "./useLineActions";
import type { Integration } from "./types";

type Props = {
  integration: Integration;
  settings: NonNullable<Integration["settings"]>;
  userId: string | null | undefined;
  actions: LineActions;
};

/**
 * A line Meta still reports as On-Premise: Coexistence numbers can't take a
 * PIN, others finish Cloud API registration here.
 */
export function OnPremiseAlert({
  integration,
  settings,
  userId,
  actions,
}: Props) {
  const { cloudRegisterPin, setCloudRegisterPin, registerCloudApiMutation } =
    actions;
  return (
    <Alert className="border-amber-500/40">
      <AlertTitle>
        {settings.coexistence_enabled
          ? "מספר Coexistence — PIN לא זמין"
          : "שלב אחרון: רישום Cloud API"}
      </AlertTitle>
      <AlertDescription className="text-sm space-y-3">
        {settings.coexistence_enabled ? (
          <>
            <p>
              המספר פעיל ב-
              <strong>WhatsApp Business App</strong> (Coexistence). Meta{" "}
              <strong>לא מאפשרת</strong> רישום Cloud API עם PIN למספרי SMB — זו
              לא טעות בקוד שהזנתם.
            </p>
            <ol className="list-decimal list-inside space-y-1 text-xs">
              <li>
                <strong>תבניות עכשיו:</strong> צרו ב-WhatsApp Manager → Message
                templates (לא דרך PIN).
              </li>
              <li>
                <strong>Coexistence מלא:</strong> למעלה בחרו &quot;מספר קיים
                ב-WhatsApp Business&quot; → Embedded Signup → סריקת QR בטלפון של
                אלי.
              </li>
              <li>
                <strong>אופציה נוספת:</strong> הפעילו Inbox ב-Meta Business
                Suite — לפעמים זה מעדכן את platform_type ל-CLOUD_API.
              </li>
              <li>
                אם נשאר תקוע — פנייה לתמיכת Meta (מצב ON_PREMISE על מספר
                Coexistence).
              </li>
            </ol>
          </>
        ) : (
          <>
            <p>
              Meta מדווחת שהמספר במצב <strong>On-Premise</strong>. ה-PIN הוא
              מאימות דו-שלבי של <strong>WhatsApp Business</strong> (הגדרות →
              חשבון). אם אין — הפעילו שם קודם, או הזינו 6 ספרות חדשות שיישמרו
              כ-PIN.
            </p>
            {integration.user_id === userId && (
              <div className="flex flex-wrap items-end justify-end gap-2 pt-1">
                <div className="space-y-1">
                  <Label
                    htmlFor={`cloud-pin-${integration.id}`}
                    className="text-xs"
                  >
                    PIN מאימות דו-שלבי
                  </Label>
                  <Input
                    id={`cloud-pin-${integration.id}`}
                    value={cloudRegisterPin}
                    onChange={(event) =>
                      setCloudRegisterPin(
                        event.target.value.replace(/\D/g, "").slice(0, 6),
                      )
                    }
                    inputMode="numeric"
                    dir="ltr"
                    placeholder="123456"
                    className="max-w-36 font-mono"
                  />
                </div>
                <Button
                  size="sm"
                  disabled={
                    !/^\d{6}$/.test(cloudRegisterPin) ||
                    registerCloudApiMutation.isPending
                  }
                  onClick={() =>
                    registerCloudApiMutation.mutate({
                      integrationId: integration.id,
                      pin: cloudRegisterPin,
                    })
                  }
                >
                  {registerCloudApiMutation.isPending && (
                    <Loader2 className="ml-2 h-4 w-4 animate-spin" />
                  )}
                  השלם רישום Cloud API
                </Button>
              </div>
            )}
          </>
        )}
      </AlertDescription>
    </Alert>
  );
}
