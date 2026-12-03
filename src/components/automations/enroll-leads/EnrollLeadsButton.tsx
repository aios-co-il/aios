import { useState } from "react";
import { UserPlus } from "lucide-react";

import { Button } from "@/components/ui/button";

import { EnrollLeadsDialog } from "./EnrollLeadsDialog";
import { triggerStage } from "./enrollLeads";

type EnrollLeadsButtonProps = {
  automationId: string;
  triggerConfigs: Array<Record<string, unknown> | null | undefined>;
};

/** Flow editor button that opens the dialog for enrolling existing leads. */
export function EnrollLeadsButton({
  automationId,
  triggerConfigs,
}: EnrollLeadsButtonProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
        <UserPlus className="h-4 w-4 ml-1" />
        הכנס לידים לפלואו
      </Button>
      {/* Mounted only while open, so the default stage reads the saved trigger. */}
      {open && (
        <EnrollLeadsDialog
          open
          onOpenChange={setOpen}
          automationId={automationId}
          defaultStage={triggerStage(triggerConfigs)}
        />
      )}
    </>
  );
}
