import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Loader2, Sparkles } from "lucide-react";

interface Props {
  feedback: string;
  setFeedback: (value: string) => void;
  revising: boolean;
  onRevise: () => void;
}

/** Free-text notes for Carmen and the button that asks her to revise the plan. */
export function ContentPlanFeedback({
  feedback,
  setFeedback,
  revising,
  onRevise,
}: Props) {
  return (
    <div className="rounded-xl border bg-muted/20 p-3">
      <Label className="text-xs">הערות לכרמן — תיקון תוכנית</Label>
      <Textarea
        className="mt-1 min-h-20 text-sm"
        value={feedback}
        onChange={(e) => setFeedback(e.target.value)}
        placeholder="לדוגמה: פחות מאמרים informational, יותר commercial, הוסף cluster ל…"
      />
      <Button
        className="mt-2 gap-1"
        variant="outline"
        disabled={revising}
        onClick={onRevise}
      >
        {revising ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <Sparkles className="h-4 w-4" />
        )}
        כרמן — עדכן לפי ההערות
      </Button>
    </div>
  );
}
