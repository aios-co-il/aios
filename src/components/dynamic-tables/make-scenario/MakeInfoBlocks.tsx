/* eslint-disable @typescript-eslint/no-explicit-any -- integration_settings is free-form JSON */
import { Link2 } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";

/** The Make.com connection name and Google Ads customer id on the table. */
export function MakeConnectionInfo({ settings }: { settings: any }) {
  return (
    <div className="bg-muted p-4 rounded-lg space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-sm text-muted-foreground">חיבור Make.com:</span>
        <span className="font-medium">
          {settings.make_connection_name || "לא מוגדר"}
        </span>
      </div>
      <div className="flex items-center justify-between">
        <span className="text-sm text-muted-foreground">Customer ID:</span>
        <span className="font-mono text-sm">
          {settings.customer_id || "לא מוגדר"}
        </span>
      </div>
    </div>
  );
}

/** Steps for wiring a scenario webhook that takes the sync dates. */
export function MakeSetupInstructions() {
  return (
    <Alert>
      <Link2 className="h-4 w-4" />
      <AlertDescription className="space-y-2">
        <p className="font-medium">איך להגדיר סנכרון עם תאריכים:</p>
        <ol className="text-xs list-decimal list-inside space-y-1">
          <li>פתח את הסנריו ב-Make.com</li>
          <li>הוסף Webhook → Custom Webhook בהתחלת הסנריו</li>
          <li>העתק את ה-Webhook URL והדבק אותו למעלה</li>
          <li>
            ב-Google Ads module, השתמש ב-
            <code className="bg-muted px-1 rounded">{"{{start_date}}"}</code> ו-
            <code className="bg-muted px-1 rounded">{"{{end_date}}"}</code>
          </li>
        </ol>
      </AlertDescription>
    </Alert>
  );
}

/** When the table last synced. */
export function MakeLastSync({ lastSyncAt }: { lastSyncAt: string }) {
  return (
    <div className="flex items-center justify-between text-sm p-3 bg-muted/50 rounded-lg">
      <span className="text-muted-foreground">סנכרון אחרון:</span>
      <span className="font-medium">
        {new Date(lastSyncAt).toLocaleString("he-IL")}
      </span>
    </div>
  );
}
