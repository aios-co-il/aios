import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { MessageSquare } from "lucide-react";

/** A note on the current variation, saved on demand. */
export function VariationCommentBox({
  commentDraft,
  setCommentDraft,
  addComment,
}: {
  commentDraft: string;
  setCommentDraft: (value: string) => void;
  addComment: () => void;
}) {
  return (
    <div className="border-t p-3">
      <Label className="flex items-center gap-1 text-xs">
        <MessageSquare className="h-3.5 w-3.5" />
        הערה לגרסה הנוכחית
      </Label>
      <Textarea
        className="mt-2 min-h-16 text-xs"
        value={commentDraft}
        onChange={(event) => setCommentDraft(event.target.value)}
        placeholder="פידבק ללקוח, לצוות או לכרמן..."
      />
      <Button
        size="sm"
        variant="outline"
        className="mt-2 w-full"
        onClick={addComment}
        disabled={!commentDraft.trim()}
      >
        שמור הערה
      </Button>
    </div>
  );
}
