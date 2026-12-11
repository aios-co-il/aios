import { Tag, User } from "lucide-react";
import { LeadTagBadgesEditable } from "@/components/leads/LeadTagSelector";
import { LeadDetailTabs } from "./LeadDetailTabs";
import { LeadDetailToolbar } from "./LeadDetailToolbar";
import type { ChatViewLead, LeadsChatViewProps } from "./types";

type DetailProps = Pick<
  LeadsChatViewProps,
  | "pipelineStages"
  | "leadStatuses"
  | "allTags"
  | "onStatusChange"
  | "onResponseStatusChange"
  | "onFollowUpDateUpdate"
  | "isCompanyNameVisible"
> & {
  lead: ChatViewLead | null;
  tagIds: Array<string>;
  isMobile: boolean;
  isDialog: boolean;
  activeTab: string;
  onTabChange: (tab: string) => void;
  onBack: () => void;
  onManageStages: () => void;
  onManageStatuses: () => void;
  onCall: () => void;
  onDelete: (leadId: string) => void;
};

/** The open lead's record, or a prompt to pick one. */
export function LeadDetailPanel({ lead, ...props }: DetailProps) {
  return (
    <div className="flex-1 flex flex-col overflow-hidden min-h-0 min-w-0">
      {lead ? (
        <>
          <LeadDetailToolbar
            {...props}
            lead={lead}
            onDelete={() => props.onDelete(lead.id)}
          />
          {props.tagIds.length > 0 && (
            <div className="px-4 py-2 border-b bg-muted/20 flex items-center gap-2">
              <Tag className="h-3.5 w-3.5 text-muted-foreground" />
              <LeadTagBadgesEditable
                leadId={lead.id}
                allTags={props.allTags}
                tagIds={props.tagIds}
              />
            </div>
          )}
          <LeadDetailTabs
            lead={lead}
            activeTab={props.activeTab}
            onTabChange={props.onTabChange}
            isMobile={props.isMobile}
          />
        </>
      ) : (
        <div className="flex-1 flex items-center justify-center text-muted-foreground">
          <div className="text-center space-y-2">
            <User className="h-12 w-12 mx-auto opacity-30" />
            <p>בחר ליד מהרשימה לצפייה בפרטים</p>
          </div>
        </div>
      )}
    </div>
  );
}
