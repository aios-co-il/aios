import type { CreativeItem } from "@/components/marketing/departments/creative/types";
import {
  defaultFormat,
  projectTypeLabel,
} from "@/components/marketing/departments/creative/utils";
import { formatUsd } from "@/components/marketing/departments/creative/imageCost";
import { getVisualStyle } from "@/components/marketing/departments/creative/visualStyles";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Coins,
  Clapperboard,
  Link2,
  MoreHorizontal,
  Palette,
  Trash2,
} from "lucide-react";
import type { CreativeProjectType } from "@/components/marketing/departments/creative/types";

/** The studio's project title, mode and the ⋯ menu for copy, costs, text layers and delete. */
export function StudioTitle({
  selected,
  isVideoWorkspace,
  projectType,
  spentUsd,
  liveTextDefault,
  onLiveTextDefaultChange,
  onLinkCopy,
  onOpenCosts,
  onDelete,
}: {
  selected: CreativeItem;
  isVideoWorkspace: boolean;
  projectType: CreativeProjectType;
  spentUsd: number;
  liveTextDefault: boolean;
  onLiveTextDefaultChange: (value: boolean) => void;
  onLinkCopy: () => void;
  onOpenCosts: () => void;
  onDelete: () => void;
}) {
  const studioModeLabel = `${isVideoWorkspace ? "סרטון" : projectTypeLabel(projectType)} · ${defaultFormat(selected.payload)}`;
  return (
    <div className="flex min-w-0 items-center gap-2">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-pink-500 to-violet-600 text-white">
        {isVideoWorkspace ? (
          <Clapperboard className="h-4 w-4" />
        ) : (
          <Palette className="h-4 w-4" />
        )}
      </div>
      <div className="min-w-0">
        <h2 className="max-w-[16rem] truncate text-sm font-bold">
          {selected.title}
        </h2>
        <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
          <Badge variant="secondary" className="h-5 px-2 text-[10px]">
            {studioModeLabel}
          </Badge>
          {!isVideoWorkspace && (
            <span className="truncate">
              {getVisualStyle(selected.payload).label}
            </span>
          )}
        </div>
      </div>
      <DropdownMenu dir="rtl">
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 shrink-0"
            aria-label="עוד פעולות"
          >
            <MoreHorizontal className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="min-w-[15rem]">
          <DropdownMenuItem onClick={onLinkCopy}>
            <Link2 className="me-2 h-3.5 w-3.5" />
            משוך קופי וקונספטים
          </DropdownMenuItem>
          <DropdownMenuItem onClick={onOpenCosts}>
            <Coins className="me-2 h-3.5 w-3.5" />
            עלויות · {formatUsd(spentUsd)}
          </DropdownMenuItem>
          {!isVideoWorkspace && (
            <DropdownMenuCheckboxItem
              checked={liveTextDefault}
              onCheckedChange={(checked) => onLiveTextDefaultChange(!!checked)}
            >
              טקסט כשכבות עריכות כברירת מחדל
            </DropdownMenuCheckboxItem>
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem
            className="text-destructive focus:text-destructive"
            onClick={onDelete}
          >
            <Trash2 className="me-2 h-3.5 w-3.5" />
            מחק פרויקט
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
