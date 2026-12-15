import { Copy } from "lucide-react";
import { copyToClipboard } from "@/lib/copyToClipboard";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { webhookUrl } from "./metaAuth";

/** The shared Meta webhook address with a copy button. */
export function WebhookCard() {
  /** Copies the address and confirms it. */
  function copyWebhook() {
    void copyToClipboard(webhookUrl, "כתובת ה-Webhook הועתקה");
  }

  return (
    <Card className="mb-6">
      <CardHeader>
        <CardTitle className="text-lg">Webhook לאפליקציית Meta</CardTitle>
        <CardDescription>
          כתובת אחת לכל הארגונים; AIOS מנתבת כל אירוע לפי Phone Number ID.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex gap-2">
        <Input
          value={webhookUrl}
          readOnly
          dir="ltr"
          className="font-mono text-xs"
        />
        <Button variant="outline" size="icon" onClick={copyWebhook}>
          <Copy className="h-4 w-4" />
        </Button>
      </CardContent>
    </Card>
  );
}
