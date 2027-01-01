import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { showWriteFailure } from "./showWriteFailure";
import { useGroupConnectionMutations } from "./useGroupConnection";
import { useOrgGroups } from "./useOrgGroups";

/**
 * The groups the connection answers, and a search that adds one. A group that came from a project
 * can go back to it.
 */
export function ConnectedGroups({
  tenantId,
  connected,
}: {
  tenantId: string;
  connected: Array<{ chatId: string; fromProject: boolean }>;
}) {
  const groups = useOrgGroups(tenantId);
  const { setGroup, returnGroup } = useGroupConnectionMutations(tenantId);
  const [filter, setFilter] = useState("");

  const busy = setGroup.isPending || returnGroup.isPending;
  const fromProject = new Map(
    connected.map((group) => [group.chatId, group.fromProject]),
  );

  const needle = filter.trim().toLowerCase();
  const shown = (groups.data ?? []).filter(
    (group) =>
      fromProject.has(group.group_chat_id) ||
      (needle && group.group_name.toLowerCase().includes(needle)),
  );

  return (
    <div className="space-y-1">
      <Label htmlFor="group-connection-groups">
        הקבוצות המחוברות. כל הודעה בהן מקבלת תשובה, וכל חברי הקבוצה רואים אותה.
      </Label>
      <Input
        id="group-connection-groups"
        placeholder="חיפוש קבוצה לפי שם"
        value={filter}
        onChange={(e) => setFilter(e.target.value)}
      />
      {groups.error && (
        <p className="text-sm text-destructive">לא הצלחתי לטעון את הקבוצות</p>
      )}
      {shown.map((group) => (
        <div key={group.group_chat_id} className="flex items-center gap-2">
          <label className="flex items-center gap-2 text-sm">
            <Checkbox
              checked={fromProject.has(group.group_chat_id)}
              disabled={busy}
              onCheckedChange={(on) =>
                setGroup.mutate(
                  { chatId: group.group_chat_id, connected: on === true },
                  { onError: showWriteFailure },
                )
              }
            />
            {group.group_name}
          </label>
          {fromProject.get(group.group_chat_id) && (
            <Button
              size="sm"
              variant="ghost"
              disabled={busy}
              onClick={() =>
                returnGroup.mutate(group.group_chat_id, {
                  onSuccess: () => toast.success("הקבוצה חזרה לפרויקט"),
                  onError: showWriteFailure,
                })
              }
            >
              החזרה לפרויקט
            </Button>
          )}
        </div>
      ))}
    </div>
  );
}
