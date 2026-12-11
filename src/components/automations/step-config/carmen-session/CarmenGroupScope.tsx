import { ChevronDown } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";
import { CarmenGroupList } from "./CarmenGroupList";
import type { CarmenFieldProps, CarmenGroupRow } from "./types";

interface CarmenGroupScopeProps extends CarmenFieldProps {
  groups: Array<CarmenGroupRow> | undefined;
  search: string;
  onSearchChange: (search: string) => void;
}

/** The pinned groups; falls back to the legacy single group. */
function selectedGroupIds(configuration: CarmenFieldProps["configuration"]) {
  return configuration?.carmen_allowed_group_ids &&
    configuration.carmen_allowed_group_ids.length > 0
    ? configuration.carmen_allowed_group_ids
    : configuration?.carmen_allowed_group_id
      ? [configuration.carmen_allowed_group_id]
      : [];
}

/** Picks the groups the agent answers in, with a name search. */
export function CarmenGroupScope({
  groups,
  search,
  onSearchChange,
  configuration,
  onConfigChange,
}: CarmenGroupScopeProps) {
  const selectedIds = selectedGroupIds(configuration);
  function toggleGroup(gid: string) {
    const next = selectedIds.includes(gid)
      ? selectedIds.filter((x) => x !== gid)
      : [...selectedIds, gid];
    onConfigChange("carmen_allowed_group_ids", next);
  }
  function groupNameById(gid: string) {
    const group = (groups || []).find((g) => (g.group_chat_id || g.id) === gid);
    return group?.group_name || gid;
  }
  return (
    <div className="space-y-2">
      <Label className="text-right block">בחר קבוצות</Label>
      <Popover>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            className="w-full justify-between text-right"
          >
            <ChevronDown className="h-4 w-4 opacity-50" />
            <span className="flex-1 text-right">
              {selectedIds.length > 0
                ? `${selectedIds.length} קבוצות נבחרו`
                : "בחר קבוצות..."}
            </span>
          </Button>
        </PopoverTrigger>
        <PopoverContent
          className="w-[--radix-popover-trigger-width] p-0"
          align="end"
        >
          <div className="p-2 border-b">
            <Input
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="חיפוש קבוצה לפי שם..."
              className="text-right h-8"
              dir="rtl"
            />
          </div>
          <ScrollArea className="h-72">
            <div className="p-2 space-y-1">
              <CarmenGroupList
                groups={groups || []}
                search={search}
                selectedIds={selectedIds}
                onToggle={toggleGroup}
              />
            </div>
          </ScrollArea>
        </PopoverContent>
      </Popover>

      {selectedIds.length > 0 && (
        <div className="flex flex-wrap gap-1 justify-end">
          {selectedIds.map((gid) => (
            <Badge key={gid} variant="secondary" className="gap-1">
              <button
                type="button"
                onClick={() => toggleGroup(gid)}
                className="hover:text-destructive"
                aria-label="הסר"
              >
                ×
              </button>
              {groupNameById(gid)}
            </Badge>
          ))}
        </div>
      )}

      {selectedIds.length > 0 && (
        <div className="flex items-center gap-1 bg-green-500/10 border border-green-500/30 rounded p-2">
          <span className="text-xs text-green-600 text-right flex-1">
            ✅ הסוכן יגיב ל-{selectedIds.length} קבוצות בלבד
          </span>
        </div>
      )}
    </div>
  );
}
