import DOMPurify from "dompurify";
import { ArrowRight, Ban, Reply, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { extractEmail, extractName } from "./gmailFormat";
import type { EmailMessage } from "./gmailTypes";

/** Tags and attributes stripped from a message body before it renders. */
const SANITIZE_OPTIONS = {
  FORBID_TAGS: ["script", "style", "iframe", "object", "embed"],
  FORBID_ATTR: [
    "onerror",
    "onload",
    "onclick",
    "onmouseover",
    "onfocus",
    "onblur",
  ],
};

/** One open message with back, reply, delete and block. */
export function GmailMessageView({
  message,
  onBack,
  onReply,
  onTrash,
  onBlock,
}: {
  message: EmailMessage;
  onBack: () => void;
  onReply: () => void;
  onTrash: () => void;
  onBlock: () => void;
}) {
  return (
    <Card>
      <CardContent className="p-6 space-y-4">
        <div className="flex items-center justify-between">
          <Button variant="ghost" size="sm" onClick={onBack}>
            <ArrowRight className="h-4 w-4 me-1" />
            חזור
          </Button>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={onReply}>
              <Reply className="h-4 w-4 me-1" />
              השב
            </Button>
            <Button variant="outline" size="sm" onClick={onTrash}>
              <Trash2 className="h-4 w-4 me-1" />
              מחק
            </Button>
            <Button variant="outline" size="sm" onClick={onBlock}>
              <Ban className="h-4 w-4 me-1" />
              חסום
            </Button>
          </div>
        </div>
        <div>
          <h2 className="text-xl font-semibold">
            {message.subject || "(ללא נושא)"}
          </h2>
          <div className="flex items-center gap-2 text-sm text-muted-foreground mt-1">
            <span>מאת: {extractName(message.from)}</span>
            <span dir="ltr" className="text-xs">
              &lt;{extractEmail(message.from)}&gt;
            </span>
          </div>
          <div className="text-xs text-muted-foreground">{message.date}</div>
        </div>
        <div
          className="border rounded p-4 bg-muted/30 prose prose-sm max-w-none overflow-auto"
          dir="auto"
          dangerouslySetInnerHTML={{
            __html: DOMPurify.sanitize(
              message.body || message.snippet || "",
              SANITIZE_OPTIONS,
            ),
          }}
        />
      </CardContent>
    </Card>
  );
}
