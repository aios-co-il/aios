import { ExternalLink, Link2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { copyToClipboard } from "@/lib/copyToClipboard";

/** The scenario's own webhook, which receives the sync dates. */
export function MakeWebhookUrlField({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="space-y-2">
      <Label className="flex items-center gap-2">
        <Link2 className="h-4 w-4" />
        Webhook URL של הסנריו (לשליחת תאריכים)
      </Label>
      <Input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="https://hook.eu1.make.com/..."
        className="font-mono text-xs"
        dir="ltr"
      />
      <p className="text-xs text-muted-foreground">
        העתק את ה-Webhook URL מהסנריו ב-Make.com (מופיע ב-Custom Webhook module)
      </p>
    </div>
  );
}

/** Our webhook that Make.com posts the synced rows back to. */
export function MakeReceiveWebhookField({
  tableId,
}: {
  tableId: string | undefined;
}) {
  const ourWebhookUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/webhook-google-ads-sync`;
  return (
    <div className="space-y-2">
      <Label>Webhook URL לקבלת נתונים (HTTP Module)</Label>
      <div className="flex gap-2">
        <Input
          value={ourWebhookUrl}
          readOnly
          className="font-mono text-xs"
          dir="ltr"
        />
        <Button
          variant="outline"
          size="icon"
          onClick={() => {
            void copyToClipboard(ourWebhookUrl, "הכתובת הועתקה");
          }}
        >
          <ExternalLink className="h-4 w-4" />
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">
        הגדר את ה-HTTP module בסנריו לשלוח POST לכתובת זו עם table_id: "
        {tableId}"
      </p>
    </div>
  );
}
