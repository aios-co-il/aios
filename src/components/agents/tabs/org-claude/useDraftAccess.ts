import { useCurrentUser } from "@/hooks/useCurrentUser";
import { type AccessRow, accessRows, samePhone } from "./claudeAccess";
import { useClaudeConnections } from "./useClaudeAccess";
import { useMemberPhones } from "./useMemberPhones";
import type { OrgClaudeDraft } from "./useOrgClaude";

export type DraftAccess = {
  rows: Array<AccessRow>;
  allowed: Array<string>;
  /** The connection is already saved with phones, which stay as they are. */
  keepsSaved: boolean;
  error: Error | null;
};

/**
 * Who will reach the connection being saved: only the member whose Claude it is, until the admin
 * switches others on. Saving again on the same line keeps the phones it has. Null while loading,
 * or when the phone is not the admin's to choose here (choosing is false).
 */
export function useDraftAccess(
  tenantId: string,
  draft: OrgClaudeDraft,
  choosing: boolean,
): DraftAccess | null {
  const { userId } = useCurrentUser();
  const members = useMemberPhones(tenantId, choosing);
  const connections = useClaudeConnections(tenantId, choosing);
  const error = members.error ?? connections.error;

  if (!choosing) {
    return null;
  }
  if (error) {
    return { rows: [], allowed: [], keepsSaved: false, error };
  }
  if (!members.data || !connections.data) {
    return null;
  }
  const ownerId = draft.owner?.userId ?? userId;
  const saved = connections.data.find(
    (c) => c.user_id === ownerId && c.integration_id === draft.lineId,
  );
  if (saved?.allowed_phones.length) {
    const allowed = saved.allowed_phones;
    return { rows: [], allowed, keepsSaved: true, error: null };
  }
  const rows = accessRows(members.data, []);
  const allowed = rows
    .filter((row) => draft.access[row.userId ?? ""] ?? row.userId === ownerId)
    .flatMap((row) => row.phone ?? []);
  return { rows, allowed, keepsSaved: false, error: null };
}

/** The rows whose phone is allowed: what the save approves first. */
export function allowedRows(access: DraftAccess): Array<AccessRow> {
  return access.rows.filter(
    ({ phone }) => phone && access.allowed.some((a) => samePhone(a, phone)),
  );
}
