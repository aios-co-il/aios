import { ShieldCheck } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import type { MetaConfig } from "./types";

/** Whether a System User token is saved, or how to create one. */
export function ManualTokenAlert({
  config,
}: {
  config: MetaConfig | undefined;
}) {
  return (
    <Alert>
      <ShieldCheck className="h-4 w-4" />
      <AlertTitle>
        {config?.has_saved_token
          ? `אסימון שמור${config.saved_token_last_4 ? ` (מסתיים ב־${config.saved_token_last_4})` : ""}`
          : "איך משיגים אסימון"}
      </AlertTitle>
      <AlertDescription className="text-sm">
        {config?.has_saved_token ? (
          <>
            אין צורך ליצור או להדביק אסימון נוסף. הקצו WABA או מספר ל־System
            User ב־Meta ולחצו על "סנכרון חשבונות ומספרים". הדבקת אסימון כאן
            תחליף את האסימון השמור.
          </>
        ) : (
          <>
            Meta Business Settings → Users → System users → יצירת משתמש מערכת →
            Add Assets ובחירת חשבון ה־WhatsApp → Generate new token עם ההרשאות{" "}
            <code>business_management</code>,{" "}
            <code>whatsapp_business_management</code> ו־
            <code>whatsapp_business_messaging</code>. האסימון נשמר ואינו נחשף
            בממשק.
          </>
        )}
      </AlertDescription>
    </Alert>
  );
}
