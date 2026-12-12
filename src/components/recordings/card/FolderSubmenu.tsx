import { Folder } from "lucide-react";
import {
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import type { FeedRecording, FolderOption } from "./types";

interface FolderSubmenuProps {
  rec: FeedRecording;
  folders: Array<FolderOption>;
  onMoveToFolder: (rec: FeedRecording, folderId: string | null) => void;
}

/** "Move to folder": no folder, then each folder, the current one bold. */
export function FolderSubmenu({
  rec,
  folders,
  onMoveToFolder,
}: FolderSubmenuProps) {
  return (
    <DropdownMenuSub>
      <DropdownMenuSubTrigger>
        <Folder className="h-4 w-4 ml-2" />
        העבר לתיקייה
      </DropdownMenuSubTrigger>
      <DropdownMenuSubContent className="max-h-72 overflow-y-auto">
        <DropdownMenuItem onClick={() => onMoveToFolder(rec, null)}>
          — ללא תיקייה —
        </DropdownMenuItem>
        {folders.length > 0 && <DropdownMenuSeparator />}
        {folders.map((f) => (
          <DropdownMenuItem
            key={f.id}
            onClick={() => onMoveToFolder(rec, f.id)}
            className={cn(
              rec.folder_id === f.id && "font-semibold text-primary",
            )}
          >
            {f.icon ? `${f.icon} ` : ""}
            {f.name}
          </DropdownMenuItem>
        ))}
        {folders.length === 0 && (
          <DropdownMenuLabel className="text-xs text-muted-foreground font-normal">
            אין תיקיות — צור תיקייה בסרגל הצד
          </DropdownMenuLabel>
        )}
      </DropdownMenuSubContent>
    </DropdownMenuSub>
  );
}
