import { Button } from "@/components/ui/button";
import { CheckCircle2, Loader2, Pencil } from "lucide-react";

interface Props {
  saving: boolean;
  approved: boolean;
  onSave: () => void;
  onApprove: () => void;
}

/** "Save manual edit" and, until approved, "approve content plan". */
export function ContentPlanActions({
  saving,
  approved,
  onSave,
  onApprove,
}: Props) {
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
      <Button
        disabled={saving}
        variant="secondary"
        className="w-full gap-1 sm:w-auto"
        onClick={onSave}
      >
        {saving ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <Pencil className="h-4 w-4" />
        )}
        שמור עריכה ידנית
      </Button>
      {!approved && (
        <Button
          disabled={saving}
          className="w-full gap-1 bg-emerald-600 hover:bg-emerald-700 sm:w-auto"
          onClick={onApprove}
        >
          <CheckCircle2 className="h-4 w-4" />
          אשר תוכנית תוכן
        </Button>
      )}
    </div>
  );
}
