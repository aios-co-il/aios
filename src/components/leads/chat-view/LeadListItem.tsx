import { format } from "date-fns";
import { he } from "date-fns/locale";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";
import { LeadTagBadges } from "@/components/leads/LeadTagSelector";
import { LeadSourceLines } from "@/components/leads/LeadOriginLines";
import { LeadAvatar } from "./LeadAvatar";
import type { ChatViewLead, ChatViewStage, ChatViewTag } from "./types";

interface LeadListItemProps {
  lead: ChatViewLead;
  isSelected: boolean;
  isChecked: boolean;
  multiSelectMode: boolean;
  stageInfo: ChatViewStage | undefined;
  statusInfo: { label: string; color: string } | undefined;
  tagIds: Array<string>;
  allTags: Array<ChatViewTag>;
  isCompanyNameVisible: boolean;
  onClick: () => void;
  onToggleChecked: () => void;
}

/** One lead row of the list: avatar, name, date, source, stage, status and tags. */
export function LeadListItem({
  lead,
  isSelected,
  isChecked,
  multiSelectMode,
  stageInfo,
  statusInfo,
  tagIds,
  allTags,
  isCompanyNameVisible,
  onClick,
  onToggleChecked,
}: LeadListItemProps) {
  const badgeClass = "text-[10px] px-1.5 py-0 h-4 border-0 text-white";
  return (
    <button
      onClick={onClick}
      style={{ maxWidth: "100%", boxSizing: "border-box" }}
      className={cn(
        "w-full p-3 hover:bg-muted/50 transition-colors cursor-pointer overflow-hidden",
        isSelected &&
          !multiSelectMode &&
          "bg-primary/10 border-r-4 border-r-primary",
        isChecked && multiSelectMode && "bg-primary/10",
      )}
    >
      <div className="flex items-start gap-2">
        <LeadAvatar name={lead.contact_name} color={stageInfo?.hexColor} />
        <div className="flex-1 min-w-0 text-right">
          <div className="flex items-center gap-1">
            <span
              dir="rtl"
              className="block font-semibold text-sm truncate flex-1 min-w-0 text-right"
            >
              {lead.contact_name || "ללא שם"}
            </span>
            <span className="text-[10px] text-muted-foreground whitespace-nowrap shrink-0">
              {lead.created_at &&
                format(new Date(lead.created_at), "dd/MM", { locale: he })}
            </span>
          </div>
          <LeadSourceLines lead={lead} compact />
          {isCompanyNameVisible && lead.company_name && (
            <p
              dir="rtl"
              className="text-xs text-muted-foreground truncate text-right"
            >
              {lead.company_name}
            </p>
          )}
          <div className="flex items-center gap-1 mt-1 flex-wrap">
            {stageInfo && (
              <Badge
                variant="outline"
                className={badgeClass}
                style={{ backgroundColor: stageInfo.hexColor }}
              >
                {stageInfo.label}
              </Badge>
            )}
            {statusInfo && (
              <Badge
                variant="outline"
                className={badgeClass}
                style={{ backgroundColor: statusInfo.color }}
              >
                {statusInfo.label}
              </Badge>
            )}
          </div>
          {tagIds.length > 0 && (
            <div className="mt-1">
              <LeadTagBadges allTags={allTags} tagIds={tagIds} />
            </div>
          )}
        </div>
        {multiSelectMode && (
          <div className="pt-1 shrink-0" onClick={(e) => e.stopPropagation()}>
            <Checkbox checked={isChecked} onCheckedChange={onToggleChecked} />
          </div>
        )}
      </div>
    </button>
  );
}
