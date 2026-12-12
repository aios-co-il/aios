import { Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { copyToClipboard } from "@/lib/copyToClipboard";

const CALLBACK_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/facebook-lead-webhook`;

/** What to paste into the Meta app's Page webhook: callback URL and token. */
export function WebhookCallbackInfo() {
  return (
    <div className="space-y-2 text-right">
      <p className="text-[10px] text-muted-foreground">
        העתק את הפרטים האלה ל-Meta App → Webhooks → Page:
      </p>
      <div className="flex items-center gap-1">
        <Button
          size="sm"
          variant="ghost"
          className="h-6 px-2"
          onClick={() =>
            void copyToClipboard(CALLBACK_URL, "הועתק!", "Callback URL")
          }
        >
          <Copy className="h-3 w-3" />
        </Button>
        <code className="text-[10px] flex-1 truncate bg-muted px-2 py-1 rounded">
          {CALLBACK_URL}
        </code>
        <Label className="text-[10px]">Callback URL:</Label>
      </div>
      <p className="text-[10px] text-muted-foreground">
        Verify Token: השתמש בערך שהוגדר ב-Secret{" "}
        <code>META_WEBHOOK_VERIFY_TOKEN</code>. סמן את השדה <code>leadgen</code>
        .
      </p>
    </div>
  );
}
