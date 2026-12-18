import { ShieldCheck } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import type { MetaAsset } from "./types";

type Props = { account: MetaAsset; metaAppId: string };

/** Warns that another app already listens on this WABA, so AIOS joins as a second listener. */
export function OtherAppsAlert({ account, metaAppId }: Props) {
  const others = (account.subscribed_apps ?? []).filter(
    (app) => app.id && app.id !== metaAppId,
  );
  if (!others.length) {
    return null;
  }
  return (
    <Alert className="mb-3 border-amber-500/40">
      <ShieldCheck className="h-4 w-4" />
      <AlertTitle>אפליקציה נוספת כבר מחוברת לחשבון הזה</AlertTitle>
      <AlertDescription className="text-sm">
        {`המספר כבר מחובר ל-Cloud API דרך: ${others
          .map((app) => app.name || app.id)
          .join(
            ", ",
          )}. AIOS יתחבר כמאזין נוסף — המספר לא יירשם מחדש וה-PIN לא ישתנה, אבל הודעות נכנסות יגיעו גם ל-AIOS וגם לאפליקציה הקיימת. אם אינכם רוצים כפילות, הסירו את האפליקציה הישנה מה-WABA לאחר החיבור.`}
      </AlertDescription>
    </Alert>
  );
}
