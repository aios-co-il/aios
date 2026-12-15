import { useState } from "react";
import { Loader2, UserPlus } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";

import { EnrollLeadsDialog } from "./EnrollLeadsDialog";
import { useSavedTriggerStage } from "./useSavedTriggerStage";

/** Flow editor button that opens the dialog for enrolling existing leads. */
export function EnrollLeadsButton({ automationId }: { automationId: string }) {
  const readSavedStage = useSavedTriggerStage(automationId);
  const [loading, setLoading] = useState(false);
  // undefined while closed; the saved trigger's stage (or null) once open.
  const [openStage, setOpenStage] = useState<string | null | undefined>();

  async function open() {
    setLoading(true);
    try {
      setOpenStage(await readSavedStage());
    } catch (error) {
      console.error("[enroll-leads] saved trigger read failed:", error);
      toast.error("שגיאה בטעינת הטריגר של הפלואו");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <Button variant="outline" size="sm" onClick={open} disabled={loading}>
        {loading ? (
          <Loader2 className="h-4 w-4 ml-1 animate-spin" />
        ) : (
          <UserPlus className="h-4 w-4 ml-1" />
        )}
        הכנס לידים לפלואו
      </Button>
      {openStage !== undefined && (
        <EnrollLeadsDialog
          open
          onOpenChange={(next) => !next && setOpenStage(undefined)}
          automationId={automationId}
          defaultStage={openStage}
        />
      )}
    </>
  );
}
