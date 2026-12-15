import { X } from "lucide-react";
import { useCurrentTenant } from "@/hooks/useCurrentTenant";
import { Badge } from "@/components/ui/badge";
import type { ChatTag } from "./chatTag";
import { useRemoveLeadTag } from "./useRemoveLeadTag";

interface LeadTagBadgesEditableProps {
  leadId: string;
  allTags: Array<ChatTag>;
  tagIds: Array<string>;
}

export function LeadTagBadgesEditable({
  leadId,
  allTags,
  tagIds,
}: LeadTagBadgesEditableProps) {
  const { tenantId } = useCurrentTenant();
  const removeTagMutation = useRemoveLeadTag(tenantId, leadId);

  const assignedTags = allTags.filter((tag) => tagIds.includes(tag.id));

  if (assignedTags.length === 0) {
    return null;
  }

  return (
    <div className="flex flex-wrap gap-1">
      {assignedTags.map((tag) => (
        <Badge
          key={tag.id}
          variant="outline"
          className="text-xs px-2 py-0.5 flex items-center gap-1"
          style={{
            backgroundColor: `${tag.color}20`,
            borderColor: tag.color,
            color: tag.color,
          }}
        >
          {tag.name}
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              removeTagMutation.mutate(tag.id);
            }}
            className="hover:bg-black/10 rounded-full p-0.5 -mr-0.5"
            disabled={removeTagMutation.isPending}
          >
            <X className="h-3 w-3" />
          </button>
        </Badge>
      ))}
    </div>
  );
}
