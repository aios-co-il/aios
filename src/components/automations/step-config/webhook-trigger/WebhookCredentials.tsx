import type { ReactNode } from "react";
import { Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { copyToClipboard } from "@/lib/copyToClipboard";

interface WebhookCredentialsProps {
  /** Edge function the webhook posts to, e.g. automation-flow-webhook. */
  functionName: string;
  automationId: string | undefined;
  secret: string | undefined;
  onSecretChange: (secret: string) => void;
  /** Help text and example shown under the URL and secret. */
  children: ReactNode;
}

/** A button that creates the webhook secret, then the webhook URL and secret to copy. */
export function WebhookCredentials({
  functionName,
  automationId,
  secret,
  onSecretChange,
  children,
}: WebhookCredentialsProps) {
  if (!secret) {
    return (
      <Button
        type="button"
        variant="outline"
        className="w-full"
        onClick={() => {
          const bytes = crypto.getRandomValues(new Uint8Array(24));
          const created = Array.from(bytes)
            .map((byte) => byte.toString(16).padStart(2, "0"))
            .join("");
          onSecretChange(created);
        }}
      >
        יצירת כתובת Webhook מאובטחת
      </Button>
    );
  }
  const webhookUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/${functionName}?automation_id=${automationId || ""}`;
  return (
    <div className="space-y-2">
      <Label className="block text-right">Webhook URL</Label>
      <div className="flex gap-2">
        <Input
          readOnly
          dir="ltr"
          className="font-mono text-[10px]"
          value={webhookUrl}
        />
        <Button
          type="button"
          variant="outline"
          size="icon"
          onClick={async () => {
            await copyToClipboard(
              webhookUrl,
              "הועתק",
              "כתובת ה-Webhook הועתקה",
            );
          }}
        >
          <Copy className="h-4 w-4" />
        </Button>
      </div>
      <Label className="block text-right">Header: x-webhook-secret</Label>
      <div className="flex gap-2">
        <Input
          readOnly
          dir="ltr"
          type="password"
          className="font-mono text-[10px]"
          value={secret}
        />
        <Button
          type="button"
          variant="outline"
          size="icon"
          onClick={async () => {
            await copyToClipboard(secret, "הועתק", "סוד ה-Webhook הועתק");
          }}
        >
          <Copy className="h-4 w-4" />
        </Button>
      </div>
      {children}
    </div>
  );
}
