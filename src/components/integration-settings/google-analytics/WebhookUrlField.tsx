import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { copyToClipboard } from "@/lib/copyToClipboard";

const GA_WEBHOOK_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/webhook-google-analytics-sync`;

/** The webhook URL Make.com posts GA data to, with a copy button. */
export function WebhookUrlField() {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    if (await copyToClipboard(GA_WEBHOOK_URL, "URL הועתק ללוח")) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }

  return (
    <div className="space-y-2">
      <label className="text-sm font-medium">Webhook URL לשליחת נתונים</label>
      <div className="flex gap-2">
        <code className="flex-1 p-3 bg-muted rounded-md text-xs overflow-x-auto font-mono">
          {GA_WEBHOOK_URL}
        </code>
        <Button variant="outline" size="icon" onClick={handleCopy}>
          {copied ? (
            <Check className="h-4 w-4 text-green-500" />
          ) : (
            <Copy className="h-4 w-4" />
          )}
        </Button>
      </div>
    </div>
  );
}
