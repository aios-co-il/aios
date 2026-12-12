import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

/** Shown when the server lacks the Meta app secrets. */
export function ConfigErrorAlert() {
  return (
    <Alert variant="destructive" className="mb-6">
      <AlertTitle>האינטגרציה עדיין לא הוגדרה בשרת</AlertTitle>
      <AlertDescription>
        יש להגדיר את הסודות <code>FACEBOOK_APP_ID</code>,{" "}
        <code>META_APP_SECRET</code>, <code>META_WHATSAPP_CONFIG_ID</code> ו־
        <code>META_WHATSAPP_WEBHOOK_VERIFY_TOKEN</code>.
      </AlertDescription>
    </Alert>
  );
}
