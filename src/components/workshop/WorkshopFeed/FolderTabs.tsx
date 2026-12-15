import { LayoutGrid, Paperclip } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SCENES_FOLDER, type folderTabs } from "../workshopFeedModel";

export const ASSETS_TAB = "__assets__";

/** The project's folder tabs: everything, each folder (the scenes one as a grid) and the assets. */
export function FolderTabs({
  folder,
  folders,
  total,
  sceneCount,
  assetCount,
  showAssets,
  onOpen,
}: {
  folder: string | null;
  folders: ReturnType<typeof folderTabs>;
  total: number;
  sceneCount: number;
  assetCount: number;
  showAssets: boolean;
  onOpen: (next: string | null) => void;
}) {
  return (
    <nav
      aria-label="תיקיות הפרויקט"
      className="flex shrink-0 gap-1.5 overflow-x-auto border-b bg-background/80 px-3 py-2"
    >
      <Button
        type="button"
        size="sm"
        variant={folder === null ? "default" : "outline"}
        className="h-7 shrink-0 rounded-full px-3 text-xs"
        onClick={() => onOpen(null)}
      >
        הכול ({total})
      </Button>
      {folders.map((entry) => (
        <Button
          key={entry.folder}
          type="button"
          size="sm"
          variant={folder === entry.folder ? "default" : "outline"}
          className="h-7 shrink-0 gap-1 rounded-full px-3 text-xs"
          onClick={() => onOpen(entry.folder)}
        >
          {entry.folder === SCENES_FOLDER && sceneCount > 0 ? (
            <LayoutGrid className="h-3 w-3" />
          ) : null}
          {entry.label} ({entry.count})
        </Button>
      ))}
      {showAssets ? (
        <Button
          type="button"
          size="sm"
          variant={folder === ASSETS_TAB ? "default" : "outline"}
          className="h-7 shrink-0 gap-1 rounded-full px-3 text-xs"
          onClick={() => onOpen(ASSETS_TAB)}
        >
          <Paperclip className="h-3 w-3" />
          נכסים ({assetCount})
        </Button>
      ) : null}
    </nav>
  );
}
