import { Checkbox } from "@/components/ui/checkbox";
import { useOrgGroups } from "./useOrgGroups";

/**
 * The WhatsApp groups this project already answers (aios#1624). One can be removed; a new group
 * connects through the groups' own Claude (GroupConnection), because this project also holds its
 * owner's private conversations.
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
  if (selected.length === 0) {
    return null;
  }

  /** The group's name, or its WhatsApp id while the names are not loaded. */
  function nameOf(chatId: string) {
    const group = groups.data?.find((row) => row.group_chat_id === chatId);
    return group?.group_name ?? chatId;
  }

  return (
    <div className="space-y-1">
      <p className="text-sm font-medium">
        קבוצות וואטסאפ שהפרויקט עונה בהן. קבוצה חדשה מחברים ב"קבוצות וואטסאפ".
      </p>
      {selected.map((chatId) => (
        <label key={chatId} className="flex items-center gap-2 text-sm">
          <Checkbox
            checked
            onCheckedChange={() =>
              onChange(selected.filter((picked) => picked !== chatId))
            }
          />
          {nameOf(chatId)}
        </label>
      ))}
    </div>
  );
}
