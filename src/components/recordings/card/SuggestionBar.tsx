import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";

interface SuggestionBarProps {
  clientName: string;
  onAccept: () => void;
  onReject: () => void;
}

/** AI client suggestion: the recording is assigned only after a person confirms. */
export function SuggestionBar({
  clientName,
  onAccept,
  onReject,
}: SuggestionBarProps) {
  return (
    <div className="flex items-center gap-1.5 rounded-md bg-primary/5 border border-primary/20 px-2 py-1">
      <Sparkles className="h-3.5 w-3.5 text-primary shrink-0" />
      <span className="text-[11px] flex-1 truncate">הצעה: {clientName}</span>
      <Button
        size="sm"
        variant="ghost"
        className="h-5 px-1.5 text-[11px] text-green-600"
        onClick={onAccept}
      >
        אשר
      </Button>
      <Button
        size="sm"
        variant="ghost"
        className="h-5 px-1.5 text-[11px] text-muted-foreground"
        onClick={onReject}
      >
        דחה
      </Button>
    </div>
  );
}
