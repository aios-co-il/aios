import { Badge } from "@/components/ui/badge";
import { softColorChipStyle } from "../softColorChip";
import type { ChatTag } from "./chatTag";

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
        <Badge
          key={tag.id}
          variant="outline"
          className="h-5 gap-1 rounded-full px-2 py-0 text-[11px] font-medium text-foreground"
          style={softColorChipStyle(tag.color)}
        >
          <span
            className="h-1.5 w-1.5 shrink-0 rounded-full"
            style={{ backgroundColor: tag.color }}
            aria-hidden="true"
          />
          {tag.name}
        </Badge>
      ))}
    </div>
  );
}
