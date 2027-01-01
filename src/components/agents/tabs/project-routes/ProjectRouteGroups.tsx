import { useMemo, useState } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useGroupConnection } from "./useGroupConnection";
import { useOrgGroups } from "./useOrgGroups";

/**
 * Picks the WhatsApp groups whose every message goes to this project (aios#1624). Anyone in a
 * picked group writes into the project's session, so the label says so. Once the
 * org has a group connection (GroupConnection), new groups join that one, and here the project's
 * own groups can only be removed.
 */
export function ProjectRouteGroups({
  tenantId,
  selected,
  onChange,
}: {
  tenantId: string;
  selected: Array<string>;
  onChange: (groups: Array<string>) => void;
}) {
  const groups = useOrgGroups(tenantId);
  const connection = useGroupConnection(tenantId);
  const takesNew = !connection.data?.connected;
  const [filter, setFilter] = useState("");
  const shown = useMemo(() => {
    const needle = filter.trim().toLowerCase();
    return (groups.data ?? []).filter(
      (group) =>
        selected.includes(group.group_chat_id) ||
        (needle && group.group_name.toLowerCase().includes(needle)),
    );
  }, [groups.data, filter, selected]);

  /** Adds or removes one group. */
  function toggle(chatId: string, on: boolean) {
    onChange(
      on
        ? [...selected, chatId]
        : selected.filter((picked) => picked !== chatId),
    );
  }

  if (!takesNew && selected.length === 0) {
    return null;
  }

  return (
    <div className="space-y-1">
      {takesNew ? (
        <>
          <Label htmlFor="project-route-groups">
            קבוצות וואטסאפ שכל הודעה בהן עוברת לפרויקט (כל חבר בקבוצה כותב לסשן)
          </Label>
          <Input
            id="project-route-groups"
            placeholder="חיפוש קבוצה לפי שם"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          />
        </>
      ) : (
        <p className="text-sm font-medium">
          קבוצות וואטסאפ שהפרויקט עונה בהן. קבוצה חדשה מחברים ב"קבוצות וואטסאפ".
        </p>
      )}
      {groups.error && (
        <p className="text-sm text-destructive">לא הצלחתי לטעון את הקבוצות</p>
      )}
      {shown.map((group) => (
        <label
          key={group.group_chat_id}
          className="flex items-center gap-2 text-sm"
        >
          <Checkbox
            checked={selected.includes(group.group_chat_id)}
            onCheckedChange={(on) => toggle(group.group_chat_id, on === true)}
          />
          {group.group_name}
        </label>
      ))}
    </div>
  );
}
