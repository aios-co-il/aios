import { Link2, MoreVertical, Pencil, Sparkles, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { FolderSubmenu } from "./FolderSubmenu";
import { hasSummary } from "./recordingFacts";
import type { FeedRecording, FolderOption } from "./types";

interface RecordingMenuProps {
  rec: FeedRecording;
  folders: Array<FolderOption>;
  onRename: () => void;
  onAssign: () => void;
  onCreateSummary: (rec: FeedRecording) => void;
  onMoveToFolder: (rec: FeedRecording, folderId: string | null) => void;
  onDelete: () => void;
}

/** The card's ⋮ menu: rename, assignment, summary, folder and delete. */
export function RecordingMenu({
  rec,
  folders,
  onRename,
  onAssign,
  onCreateSummary,
  onMoveToFolder,
  onDelete,
}: RecordingMenuProps) {
  return (
    <DropdownMenu dir="rtl">
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0">
          <MoreVertical className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        <DropdownMenuItem onClick={onRename}>
          <Pencil className="h-4 w-4 ml-2" />
          שנה שם
        </DropdownMenuItem>
        <DropdownMenuItem onClick={onAssign}>
          <Link2 className="h-4 w-4 ml-2" />
          ניהול שיוך
        </DropdownMenuItem>
        {rec.transcription && (
          <DropdownMenuItem onClick={() => onCreateSummary(rec)}>
            <Sparkles className="h-4 w-4 ml-2" />
            {hasSummary(rec) ? "צור סיכום מפורט מחדש" : "צור סיכום מפורט"}
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <FolderSubmenu
          rec={rec}
          folders={folders}
          onMoveToFolder={onMoveToFolder}
        />
        <DropdownMenuSeparator />
        <DropdownMenuItem
          className="text-destructive focus:text-destructive"
          onClick={onDelete}
        >
          <Trash2 className="h-4 w-4 ml-2" />
          מחק הקלטה
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
