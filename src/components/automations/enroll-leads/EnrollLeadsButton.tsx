import { useState } from "react";
import { UserPlus } from "lucide-react";

import { Button } from "@/components/ui/button";

import { EnrollLeadsDialog } from "./EnrollLeadsDialog";
import { useSavedTriggerStage } from "./useSavedTriggerStage";

/** Flow editor button that opens the dialog for enrolling existing leads. */
export function EnrollLeadsButton({ automationId }: { automationId: string }) {
  const [open, setOpen] = useState(false);
  const savedStage = useSavedTriggerStage(automationId, open);

  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
        <UserPlus className="h-4 w-4 ml-1" />
        הכנס לידים לפלואו
      </Button>
      {/* Mounted once the saved trigger is read, so it sets the default stage. */}
      {open && !savedStage.isPending && (
        <EnrollLeadsDialog
          open
          onOpenChange={setOpen}
          automationId={automationId}
          defaultStage={savedStage.data ?? null}
        />
      )}
    </>
  );
}
