import { useCurrentTenant } from "@/hooks/useCurrentTenant";
import type { ChatTag } from "./chatTag";
import { LeadTagChip } from "./LeadTagChip";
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
        <LeadTagChip
          key={tag.id}
          tag={tag}
          removeDisabled={removeTagMutation.isPending}
          onRemove={() => removeTagMutation.mutate(tag.id)}
        />
      ))}
    </div>
  );
}
