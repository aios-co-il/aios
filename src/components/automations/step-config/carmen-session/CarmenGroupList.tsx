import { Checkbox } from "@/components/ui/checkbox";
import type { CarmenGroupRow } from "./types";

interface CarmenGroupListProps {
  groups: Array<CarmenGroupRow>;
  search: string;
  selectedIds: Array<string>;
  onToggle: (groupId: string) => void;
}

/** The groups whose name matches the search, each with its checkbox. */
export function CarmenGroupList({
  groups,
  search,
  selectedIds,
  onToggle,
}: CarmenGroupListProps) {
  const q = search.trim().toLowerCase();
  const filtered = groups.filter(
    (g) => !q || (g.group_name || "").toLowerCase().includes(q),
  );
  if (filtered.length === 0) {
    return (
      <p className="text-xs text-muted-foreground text-center py-4">
        {groups.length === 0 ? "אין קבוצות זמינות" : "לא נמצאו קבוצות"}
      </p>
    );
  }
  return (
    <>
      {filtered.map((g) => {
        const gid = g.group_chat_id || g.id;
        return (
          <label
            key={g.id}
            className="flex items-center gap-2 p-2 hover:bg-accent rounded cursor-pointer text-right"
          >
            <Checkbox
              checked={selectedIds.includes(gid)}
              onCheckedChange={() => onToggle(gid)}
            />
            <span className="flex-1 text-sm">{g.group_name}</span>
          </label>
        );
      })}
    </>
  );
}
