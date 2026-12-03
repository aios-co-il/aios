import { useEffect, useMemo, useState } from "react";
import { Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { Enums } from "@/integrations/supabase/types";

import { EnrollFilters } from "./EnrollFilters";
import { EnrollLeadList } from "./EnrollLeadList";
import { EnrollProgressView } from "./EnrollProgressView";
import { eligibleLeads, initialSelection } from "./enrollLeads";
import { useEnrollCandidates } from "./useEnrollCandidates";
import { useEnrollLeads } from "./useEnrollLeads";

/** Skipped by default: a lead marked not relevant should get no follow-up. */
const DEFAULT_EXCLUDED: Array<string> = [
  "not_relevant" satisfies Enums<"lead_response_status">,
];

type EnrollLeadsDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  automationId: string;
  defaultStage: string | null;
};

/** Picks leads already in a stage and runs the flow for each of them (AIO-707). */
export function EnrollLeadsDialog({
  open,
  onOpenChange,
  automationId,
  defaultStage,
}: EnrollLeadsDialogProps) {
  const [stage, setStage] = useState(defaultStage ?? "");
  const [excluded, setExcluded] = useState(DEFAULT_EXCLUDED);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [confirming, setConfirming] = useState(false);
  const candidates = useEnrollCandidates(automationId, stage);
  const { enroll, isEnrolling, progress, reset } = useEnrollLeads(automationId);

  const leads = useMemo(
    () => eligibleLeads(candidates.data?.leads ?? [], excluded),
    [candidates.data, excluded],
  );
  const reachedLeadIds = useMemo(
    () => candidates.data?.reachedLeadIds ?? new Set<string>(),
    [candidates.data],
  );

  // A new stage, filter or list starts from the default ticks again, and
  // needs a fresh confirm: the user confirms only the set they saw.
  useEffect(() => {
    setSelected(initialSelection(leads, reachedLeadIds));
    setConfirming(false);
  }, [leads, reachedLeadIds]);

  function changeSelection(next: Set<string>) {
    setSelected(next);
    setConfirming(false);
  }

  function close(next: boolean) {
    if (isEnrolling) {
      return;
    }
    if (!next) {
      reset();
      setConfirming(false);
    }
    onOpenChange(next);
  }

  function start() {
    setConfirming(false);
    enroll(leads.filter((lead) => selected.has(lead.id)));
  }

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="sm:max-w-lg" dir="rtl">
        <DialogHeader>
          <DialogTitle>הכנסת לידים לפלואו</DialogTitle>
          <DialogDescription>
            הפלואו ירוץ לכל ליד שתסמן, כאילו הוא נכנס עכשיו לשלב.
          </DialogDescription>
        </DialogHeader>

        {progress.total > 0 ? (
          <EnrollProgressView progress={progress} />
        ) : (
          <div className="space-y-4">
            <EnrollFilters
              stage={stage}
              onStageChange={setStage}
              excluded={excluded}
              onExcludedChange={setExcluded}
            />
            {candidates.isLoading ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
              <EnrollLeadList
                leads={leads}
                reachedLeadIds={reachedLeadIds}
                selected={selected}
                onSelectedChange={changeSelection}
              />
            )}
            {candidates.error && (
              <p className="text-sm text-destructive">שגיאה בטעינת הלידים.</p>
            )}
            {confirming && (
              <p className="text-sm text-amber-700">
                {confirmMessage(selected, reachedLeadIds)}
              </p>
            )}
          </div>
        )}

        <DialogFooter>
          {progress.total > 0 ? (
            <Button onClick={() => close(false)} disabled={isEnrolling}>
              סגור
            </Button>
          ) : (
            <Button
              disabled={selected.size === 0}
              onClick={confirming ? start : () => setConfirming(true)}
            >
              {confirming ? "כן, הכנס" : `הכנס ${selected.size} לידים`}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/**
 * The confirm warning: how many leads get the first messages now, and how many
 * of them already went through the flow and will get them again.
 */
function confirmMessage(
  selected: ReadonlySet<string>,
  reachedLeadIds: ReadonlySet<string>,
): string {
  const again = [...selected].filter((id) => reachedLeadIds.has(id)).length;
  const repeat = again
    ? ` ${again} מהם כבר עברו את הפלואו ויקבלו את ההודעות שוב.`
    : "";
  return `ההודעות הראשונות של הפלואו יישלחו עכשיו ל־${selected.size} לידים.${repeat} להמשיך?`;
}
