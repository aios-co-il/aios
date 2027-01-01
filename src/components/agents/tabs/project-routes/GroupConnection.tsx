import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { showWriteFailure } from "./showWriteFailure";
import {
  useGroupConnection,
  useGroupConnectionMutations,
} from "./useGroupConnection";
import { useOrgGroups } from "./useOrgGroups";

/**
 * The Claude that answers the org's WhatsApp groups. It sees only the group a message came from,
 * never a project or anyone's private conversation.
 */
export function GroupConnection({ tenantId }: { tenantId: string }) {
  const connection = useGroupConnection(tenantId);
  if (connection.error) {
    return (
      <p className="text-sm text-destructive">
        לא הצלחתי לטעון את חיבור הקבוצות
      </p>
    );
  }
  if (!connection.data) {
    return null;
  }

  return (
    <div className="space-y-3 rounded border p-3">
      <div>
        <div className="font-medium">קבוצות וואטסאפ</div>
        <p className="text-sm text-muted-foreground">
          Claude נפרד לקבוצות. הוא רואה רק את הקבוצה שההודעה הגיעה ממנה, בלי
          השיחות הפרטיות שלך ובלי הפרויקטים.
        </p>
      </div>
      <RoutineForm tenantId={tenantId} connected={connection.data.connected} />
      {connection.data.connected && (
        <ConnectedGroups
          tenantId={tenantId}
          connected={connection.data.groups}
        />
      )}
    </div>
  );
}

/** The routine's address and token; the token is saved to the vault and never shown again. */
function RoutineForm({
  tenantId,
  connected,
}: {
  tenantId: string;
  connected: boolean;
}) {
  const { save } = useGroupConnectionMutations(tenantId);
  const [url, setUrl] = useState("");
  const [token, setToken] = useState("");

  /** Saves both and clears the token from the screen. */
  function submit() {
    save.mutate(
      { url: url.trim(), token: token.trim() },
      {
        onSuccess: () => {
          setUrl("");
          setToken("");
          toast.success("נשמר");
        },
        onError: showWriteFailure,
      },
    );
  }

  return (
    <div className="space-y-2">
      <div className="space-y-1">
        <Label htmlFor="group-connection-url">כתובת ההפעלה של המשימה</Label>
        <Input
          id="group-connection-url"
          dir="ltr"
          placeholder="https://api.anthropic.com/v1/claude_code/routines/trig_…/fire"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
        />
      </div>
      <div className="space-y-1">
        <Label htmlFor="group-connection-token">הטוקן של המשימה</Label>
        <Input
          id="group-connection-token"
          dir="ltr"
          type="password"
          autoComplete="off"
          value={token}
          onChange={(e) => setToken(e.target.value)}
        />
      </div>
      <Button
        size="sm"
        disabled={!url.trim() || !token.trim() || save.isPending}
        onClick={submit}
      >
        {connected ? "החלפת החיבור" : "חיבור"}
      </Button>
    </div>
  );
}

/** The groups the connection answers, and a search that adds one. */
function ConnectedGroups({
  tenantId,
  connected,
}: {
  tenantId: string;
  connected: Array<string>;
}) {
  const groups = useOrgGroups(tenantId);
  const { setGroup } = useGroupConnectionMutations(tenantId);
  const [filter, setFilter] = useState("");

  const needle = filter.trim().toLowerCase();
  const shown = (groups.data ?? []).filter(
    (group) =>
      connected.includes(group.group_chat_id) ||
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
        <label
          key={group.group_chat_id}
          className="flex items-center gap-2 text-sm"
        >
          <Checkbox
            checked={connected.includes(group.group_chat_id)}
            disabled={setGroup.isPending}
            onCheckedChange={(on) =>
              setGroup.mutate(
                { chatId: group.group_chat_id, connected: on === true },
                { onError: showWriteFailure },
              )
            }
          />
          {group.group_name}
        </label>
      ))}
    </div>
  );
}
