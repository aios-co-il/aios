import { Loader2, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

interface CommandInputProps {
  value: string;
  onChange: (value: string) => void;
  isRunning: boolean;
  onRun: () => void;
}

/** The command box and send button; Ctrl/Cmd+Enter sends. */
export function CommandInput({
  value,
  onChange,
  isRunning,
  onRun,
}: CommandInputProps) {
  return (
    <>
      <div className="flex gap-2 items-end">
        <Textarea
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="למשל: שלח הודעת מעקב לכל הלידים החדשים מהיום..."
          className="min-h-[60px] max-h-[120px] resize-none"
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
              e.preventDefault();
              onRun();
            }
          }}
        />
        <Button
          size="icon"
          onClick={onRun}
          disabled={isRunning || !value.trim()}
          className="flex-shrink-0 h-10 w-10"
        >
          {isRunning ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Send className="h-4 w-4" />
          )}
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">Ctrl+Enter לשליחה מהירה</p>
    </>
  );
}
