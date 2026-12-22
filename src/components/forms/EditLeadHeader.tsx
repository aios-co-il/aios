import { DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { OnboardingLinkButton } from "@/components/onboarding/OnboardingLinkButton";

/** The lead dialog's title with the onboarding link button. */
export function EditLeadHeader({ leadId }: { leadId: string }) {
  return (
    <DialogHeader>
      <div className="flex items-center justify-between gap-3">
        <DialogTitle>ערוך ליד</DialogTitle>
        {leadId && <OnboardingLinkButton leadId={leadId} />}
      </div>
    </DialogHeader>
  );
}
