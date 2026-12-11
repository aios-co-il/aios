import { Mail, Send, Settings } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

/** The inbox title, connected account, settings and "new email" buttons. */
export function GmailTopBar({
  googleEmail,
  onOpenSettings,
  onCompose,
}: {
  googleEmail: string | null | undefined;
  onOpenSettings: () => void;
  onCompose: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="flex items-center gap-2">
        <h1 className="text-xl font-bold flex items-center gap-2">
          <Mail className="h-5 w-5" />
          תיבת דואר
        </h1>
        <Badge variant="outline" className="text-xs hidden sm:inline-flex">
          {googleEmail}
        </Badge>
      </div>
      <div className="flex gap-2">
        <Button
          variant="outline"
          size="icon"
          className="h-9 w-9"
          onClick={onOpenSettings}
        >
          <Settings className="h-4 w-4" />
        </Button>
        <Button size="sm" onClick={onCompose}>
          <Send className="h-4 w-4 me-2" />
          מייל חדש
        </Button>
      </div>
    </div>
  );
}
