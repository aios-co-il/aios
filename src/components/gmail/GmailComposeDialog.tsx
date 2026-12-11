import { Loader2, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { Compose } from "./useCompose";

/** Writes a new email or a reply. */
export function GmailComposeDialog({ compose }: { compose: Compose }) {
  return (
    <Dialog open={compose.isOpen} onOpenChange={compose.setIsOpen}>
      <DialogContent className="max-w-lg" dir="rtl">
        <DialogHeader>
          <DialogTitle>
            {compose.replyMode ? "השב למייל" : "מייל חדש"}
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <Input
            placeholder="אל:"
            dir="ltr"
            value={compose.to}
            onChange={(e) => compose.setTo(e.target.value)}
          />
          <Input
            placeholder="נושא:"
            value={compose.subject}
            onChange={(e) => compose.setSubject(e.target.value)}
          />
          <Textarea
            placeholder="תוכן ההודעה..."
            value={compose.body}
            onChange={(e) => compose.setBody(e.target.value)}
            rows={8}
          />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => compose.setIsOpen(false)}>
            ביטול
          </Button>
          <Button onClick={compose.send} disabled={compose.sending}>
            {compose.sending ? (
              <Loader2 className="animate-spin h-4 w-4 me-2" />
            ) : (
              <Send className="h-4 w-4 me-2" />
            )}
            שלח
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
