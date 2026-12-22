import type { ChatTag } from "./chatTag";
import { LeadTagChip } from "./LeadTagChip";

interface LeadTagBadgesProps {
  allTags: Array<ChatTag>;
  tagIds: Array<string>;
}

export function LeadTagBadges({ allTags, tagIds }: LeadTagBadgesProps) {
  const assignedTags = allTags.filter((tag) => tagIds.includes(tag.id));

  if (assignedTags.length === 0) {
    return null;
  }

  return (
    <div className="flex flex-wrap gap-1">
      {assignedTags.map((tag) => (
        <LeadTagChip key={tag.id} tag={tag} />
      ))}
    </div>
  );
}
