import { useCurrentUser } from "@/hooks/useCurrentUser";
import { useClaudeConnections } from "./useClaudeAccess";
import { useClaudeMembers } from "./useClaudeMembers";
import type { OrgClaudeDraft } from "./useOrgClaude";

/**
 * Before saving: the connection this save replaces, the signed-in admin's own or that of the
 * member a super admin chose. For a member who is not an admin AIOS tells only that a connection
 * exists, not on which line.
 */
export function OrgClaudeReplaceWarning({
  tenantId,
  draft,
}: {
  tenantId: string;
  draft: OrgClaudeDraft;
}) {
  const { userId } = useCurrentUser();
  const connections = useClaudeConnections(tenantId);
  const members = useClaudeMembers(tenantId);
  const { owner, lineId } = draft;
  const ownerId = owner?.userId ?? userId;
  const word = draft.wakeWord.trim().toLowerCase();

  const replaced = connections.data?.some(
    (c) =>
      c.user_id === ownerId &&
      (c.integration_id === lineId ||
        // A connection for one line takes over from the same user's every-line one.
        (c.active &&
          c.integration_id === null &&
          c.wake_word.toLowerCase() === word)),
  );
  const maybeReplaced = members.data?.some(
    (m) => m.user_id === ownerId && m.connected,
  );
  if (!replaced && !maybeReplaced) {
    return null;
  }
  const whose = owner ? `על שם ${owner.name}` : "על שמך";
  return (
    <p role="status" className="text-sm font-medium text-destructive">
      {replaced
        ? `כבר יש חיבור שמור ${whose}. השמירה תחליף את המשימה, הטוקן ומילת ההפעלה שלו.`
        : `כבר יש חיבור פעיל ${whose}. אם הוא על אותו קו, השמירה תחליף את המשימה, הטוקן ומילת ההפעלה שלו.`}
    </p>
  );
}
