import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Loader2, Paperclip, Send } from "lucide-react";

/** The Word-file checkbox, the personal note and the send button. */
export function MessageAndSend(props: {
  hasDocx: boolean;
  attachDocx: boolean;
  onAttachDocxChange: (on: boolean) => void;
  messageText: string;
  onMessageTextChange: (text: string) => void;
  onSend: () => void;
  isSending: boolean;
  canSend: boolean;
}) {
  return (
    <>
      {props.hasDocx && (
        <label className="flex items-center gap-2 cursor-pointer text-sm">
          <Checkbox
            checked={props.attachDocx}
            onCheckedChange={(checked) => props.onAttachDocxChange(!!checked)}
          />
          <Paperclip className="h-4 w-4 text-muted-foreground" />
          <span>צרף גם את קובץ ה-Word של הסיכום</span>
        </label>
      )}

      <div>
        <Label htmlFor="summary-message-text" className="text-sm">
          טקסט מלווה (אופציונלי)
        </Label>
        <Textarea
          id="summary-message-text"
          value={props.messageText}
          onChange={(e) => props.onMessageTextChange(e.target.value)}
          placeholder="הודעה אישית שתופיע לפני הסיכום..."
          rows={2}
        />
      </div>

      <Button
        onClick={props.onSend}
        disabled={props.isSending || !props.canSend}
        className="w-full"
      >
        {props.isSending ? (
          <>
            <Loader2 className="ml-2 h-4 w-4 animate-spin" />
            שולח...
          </>
        ) : (
          <>
            <Send className="ml-2 h-4 w-4" />
            שלח סיכום
          </>
        )}
      </Button>
    </>
  );
}
