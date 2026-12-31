import { toast } from "sonner";
import { useDismissCardDrafts } from "@/components/card-drafts/useDismissCardDrafts";
import { Button } from "@/components/ui/button";

type ConfirmOursButtonProps = { tenantId: string | null; findingId: string };

/**
 * Tells Carmen that the unknown person of a budget finding is one of ours: the
 * dismissal closes the finding, and the budget check knows the person from
 * then on. The database allows it to the tenant's owners only.
 */
export function ConfirmOursButton({
  tenantId,
  findingId,
}: ConfirmOursButtonProps) {
  const dismiss = useDismissCardDrafts(tenantId);

  /** Dismisses the finding and says whether the database took it. */
  async function confirm() {
    const [result] = await dismiss.mutateAsync([findingId]);
    if (result?.error === "owner_only") {
      toast.error("רק בעלי הארגון יכולים לאשר");
    } else if (result?.error) {
      toast.error("לא הצלחנו לשמור. נסו שוב.");
    } else {
      toast.success("נשמר. כרמן תזהה את האדם הזה מעכשיו.");
    }
  }

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className="h-7 px-2 text-xs"
      disabled={dismiss.isPending}
      onClick={() => void confirm()}
    >
      זה אחד משלנו
    </Button>
  );
}
