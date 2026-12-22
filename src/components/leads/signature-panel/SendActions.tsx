import { Link } from "react-router-dom";
import { Pencil, Plus, Send } from "lucide-react";
import { Button } from "@/components/ui/button";

interface SendActionsProps {
  sourceDocId: string;
  canSend: boolean;
  buildPath: (path: string) => string;
  onSend: () => void;
}

export function SendActions({
  sourceDocId,
  canSend,
  buildPath,
  onSend,
}: SendActionsProps) {
  return (
    <div className="flex flex-wrap gap-2">
      <Button onClick={onSend} disabled={!canSend}>
        <Send className="h-4 w-4 ml-2" />
        שלח לחתימה
      </Button>
      {sourceDocId && (
        <Button variant="secondary" asChild>
          <Link to={buildPath(`signatures?edit=${sourceDocId}`)}>
            <Pencil className="h-4 w-4 ml-2" />
            ערוך שדות
          </Link>
        </Button>
      )}
      <Button variant="outline" asChild>
        <Link to={buildPath("signatures")}>
          <Plus className="h-4 w-4 ml-2" />
          ניהול מסמכים מתקדם
        </Link>
      </Button>
    </div>
  );
}
