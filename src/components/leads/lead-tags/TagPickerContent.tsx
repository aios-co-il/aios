import { Search, Settings } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import type { ChatTag } from "./chatTag";

interface TagPickerContentProps {
  allTags: Array<ChatTag>;
  contactTags: Array<string>;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  onToggle: (tagId: string, isAssigned: boolean) => void;
  onOpenManager: () => void;
}

/** Search, the tag checklist and the link to the tags manager. */
export function TagPickerContent({
  allTags,
  contactTags,
  searchQuery,
  onSearchChange,
  onToggle,
  onOpenManager,
}: TagPickerContentProps) {
  const filteredTags = allTags.filter((tag) =>
    tag.name.toLowerCase().includes(searchQuery.toLowerCase()),
  );
  return (
    <>
      {allTags.length > 3 && (
        <div className="relative mb-2">
          <Search className="absolute right-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="חיפוש תגית..."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            className="pr-8 h-8 text-sm"
            dir="rtl"
          />
        </div>
      )}

      <div className="space-y-1 max-h-[250px] overflow-y-auto">
        {allTags.length === 0 ? (
          <div className="text-center text-muted-foreground text-sm py-2">
            אין תגיות זמינות
          </div>
        ) : filteredTags.length === 0 ? (
          <div className="text-center text-muted-foreground text-sm py-2">
            לא נמצאו תגיות
          </div>
        ) : (
          filteredTags.map((tag) => {
            const isAssigned = contactTags.includes(tag.id);
            return (
              <div
                key={tag.id}
                className="flex items-center gap-2 p-2 rounded-md hover:bg-muted cursor-pointer"
                onClick={() => onToggle(tag.id, isAssigned)}
              >
                <Checkbox checked={isAssigned} />
                <div
                  className="w-3 h-3 rounded-full flex-shrink-0"
                  style={{ backgroundColor: tag.color }}
                />
                <span className="text-sm flex-1">{tag.name}</span>
              </div>
            );
          })
        )}
      </div>

      <div className="border-t border-border mt-2 pt-2">
        <Button
          variant="ghost"
          size="sm"
          className="w-full justify-start text-muted-foreground hover:text-foreground"
          onClick={onOpenManager}
        >
          <Settings className="h-4 w-4 ml-2" />
          ניהול תגיות
        </Button>
      </div>
    </>
  );
}
