import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { LeadTagSelector } from "@/components/leads/LeadTagSelector";
import { FollowUpDatePicker } from "@/components/leads/FollowUpDatePicker";
import { OnboardingLinkButton } from "@/components/onboarding/OnboardingLinkButton";
import { LeadAvatar } from "./LeadAvatar";
import { LeadContactActions } from "./LeadContactActions";
import { StageAndStatusSelects } from "./StageAndStatusSelects";
import type { ChatViewLead, LeadsChatViewProps } from "./types";

type ToolbarProps = Pick<
  LeadsChatViewProps,
  | "pipelineStages"
  | "leadStatuses"
  | "onStatusChange"
  | "onResponseStatusChange"
  | "onFollowUpDateUpdate"
  | "isCompanyNameVisible"
> & {
  lead: ChatViewLead;
  tagIds: Array<string>;
  isMobile: boolean;
  isDialog: boolean;
  onBack: () => void;
  onManageStages: () => void;
  onManageStatuses: () => void;
  onCall: () => void;
  onDelete: () => void;
};

/** Header of the open lead: back (mobile), name, and its quick actions. */
export function LeadDetailToolbar(props: ToolbarProps) {
  const { lead, isMobile, isDialog } = props;
  // On phones the row scrolls sideways, so calling and mailing come before the rest.
  const contactActions = (
    <LeadContactActions
      lead={lead}
      onCall={props.onCall}
      onDelete={props.onDelete}
    />
  );
  return (
    <div
      className={cn(
        "flex items-center gap-2 border-b bg-background/95 backdrop-blur-sm shrink-0 flex-wrap",
        isMobile ? "p-2" : "p-3",
        isDialog && "pl-12",
      )}
    >
      {isMobile && !isDialog && (
        <Button
          variant="ghost"
          size="icon"
          className="h-9 w-9 shrink-0"
          onClick={props.onBack}
        >
          <ArrowRight className="h-5 w-5" />
        </Button>
      )}
      <div className="flex items-center gap-3 flex-1 min-w-0">
        <LeadAvatar
          name={lead.contact_name}
          color={
            props.pipelineStages.find((s) => s.id === lead.status)?.hexColor
          }
        />
        <div className="min-w-0 text-right">
          <h2
            dir="rtl"
            className="block font-bold text-base truncate text-right"
          >
            {lead.contact_name || "ללא שם"}
          </h2>
          {props.isCompanyNameVisible && lead.company_name && (
            <p
              dir="rtl"
              className="text-xs text-muted-foreground truncate text-right"
            >
              {lead.company_name}
            </p>
          )}
        </div>
      </div>

      <div
        className={cn(
          "flex items-center gap-1.5",
          isMobile
            ? "w-full overflow-x-auto py-0.5 [scrollbar-width:none] [&>*]:shrink-0"
            : "flex-wrap",
        )}
      >
        <StageAndStatusSelects
          lead={lead}
          pipelineStages={props.pipelineStages}
          leadStatuses={props.leadStatuses}
          onStatusChange={props.onStatusChange}
          onResponseStatusChange={props.onResponseStatusChange}
          onManageStages={props.onManageStages}
          onManageStatuses={props.onManageStatuses}
        />
        {isMobile && contactActions}
        <LeadTagSelector leadId={lead.id} initialTagIds={props.tagIds} />
        <FollowUpDatePicker
          leadId={lead.id}
          currentDate={lead.follow_up_date}
          onOptimisticUpdate={props.onFollowUpDateUpdate}
        />
        <OnboardingLinkButton leadId={lead.id} />
        {!isMobile && contactActions}
      </div>
    </div>
  );
}
