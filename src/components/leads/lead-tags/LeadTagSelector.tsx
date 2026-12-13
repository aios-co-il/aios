import { useState } from "react";
import { Tag } from "lucide-react";
import { useCurrentTenant } from "@/hooks/useCurrentTenant";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { ChatTagsManager } from "@/components/chat/ChatTagsManager";
import { TagPickerContent } from "./TagPickerContent";
import { useChatTags } from "./useChatTags";
import { useLeadTagIds } from "./useLeadTagIds";
import { useToggleLeadTag } from "./useToggleLeadTag";

interface LeadTagSelectorProps {
  leadId: string;
  /** Pre-fetched tag IDs to avoid N+1 queries */
  initialTagIds?: Array<string>;
}

export function LeadTagSelector({
  leadId,
  initialTagIds,
}: LeadTagSelectorProps) {
  const { tenantId } = useCurrentTenant();
  const [isOpen, setIsOpen] = useState(false);
  const [isManagerOpen, setIsManagerOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  // Reset search when popover closes
  function handleOpenChange(open: boolean) {
    setIsOpen(open);
    if (!open) {
      setSearchQuery("");
    }
  }

  const { data: allTags = [] } = useChatTags(tenantId);
  const { data: fetchedContactTags = [] } = useLeadTagIds(
    tenantId,
    leadId,
    initialTagIds,
  );
  const contactTags = initialTagIds ?? fetchedContactTags;
  const toggleTagMutation = useToggleLeadTag(tenantId, leadId);

  function handleOpenManager() {
    setIsOpen(false);
    setIsManagerOpen(true);
  }

  return (
    <>
      <Popover open={isOpen} onOpenChange={handleOpenChange}>
        <PopoverTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7 shrink-0 rounded-full text-muted-foreground hover:text-foreground"
            title="תגיות"
          >
            <Tag className="h-4 w-4" />
          </Button>
        </PopoverTrigger>
        <PopoverContent
          className="w-64 p-2 bg-background z-[100]"
          align="start"
          dir="rtl"
        >
          <TagPickerContent
            allTags={allTags}
            contactTags={contactTags}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            onToggle={(tagId, isAssigned) =>
              toggleTagMutation.mutate({ tagId, isAssigned })
            }
            onOpenManager={handleOpenManager}
          />
        </PopoverContent>
      </Popover>

      <ChatTagsManager
        open={isManagerOpen}
        onOpenChange={setIsManagerOpen}
        showTrigger={false}
      />
    </>
  );
}
