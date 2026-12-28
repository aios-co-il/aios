import { accessRows } from "./claudeAccess";
import { OrgClaudePeople } from "./OrgClaudePeople";
import {
  type ClaudeConnection,
  useClaudeConnections,
  useSetPhoneAllowed,
} from "./useClaudeAccess";
import { type MemberPhone, useMemberPhones } from "./useMemberPhones";
import { useOrgClaudeLines } from "./useOrgClaude";

/**
 * Who reaches each saved Claude connection: a switch per member of the org, changed without the
 * routine's URL and token. Whoever is allowed is answered by that Claude, with the permissions of
 * the member who connected it. An admin sees their own connections, a super admin every admin's.
 */
export function OrgClaudeAccess({ tenantId }: { tenantId: string }) {
  const connections = useClaudeConnections(tenantId);
  const members = useMemberPhones(tenantId);
  const error = connections.error ?? members.error;

  if (error) {
    return (
      <p role="alert" className="text-xs text-destructive">
        טעינת רשימת המורשים נכשלה: {error.message}
      </p>
    );
  }
  return connections.data
    ?.filter((connection) => connection.active)
    .map((connection) => (
      <ConnectionAccess
        key={connection.link_id}
        tenantId={tenantId}
        connection={connection}
        members={members.data ?? []}
      />
    ));
}

function ConnectionAccess({
  tenantId,
  connection,
  members,
}: {
  tenantId: string;
  connection: ClaudeConnection;
  members: ReadonlyArray<MemberPhone>;
}) {
  const set = useSetPhoneAllowed(tenantId);
  const lines = useOrgClaudeLines(tenantId);
  const { allowed_phones: allowed, integration_id: lineId } = connection;
  const owner = members.find((m) => m.user_id === connection.user_id);
  const line = lineId
    ? (lines.data?.find((l) => l.id === lineId)?.display_name ?? "קו אחד")
    : "כל הקווים";

  return (
    <div className="space-y-3 rounded-md border p-3">
      <div>
        <p className="text-sm font-medium">
          מי מגיע ל-Claude של {owner?.full_name || owner?.email || "המשתמש"} (
          {line}, "{connection.wake_word}")
        </p>
        <p className="text-xs text-muted-foreground">
          מי שמורשה מקבל תשובות בהרשאות ובחיבורים האישיים של בעל החיבור.
        </p>
      </div>
      {allowed.length === 0 && (
        <p role="alert" className="text-xs text-destructive">
          אף אחד לא מורשה, ולכן אף הודעה לא מגיעה ל-Claude הזה.
        </p>
      )}
      <OrgClaudePeople
        tenantId={tenantId}
        rows={accessRows(members, allowed)}
        allowed={allowed}
        disabled={set.isPending}
        onChange={(row, on) =>
          set.mutate({ linkId: connection.link_id, row, allowed: on })
        }
      />
    </div>
  );
}
