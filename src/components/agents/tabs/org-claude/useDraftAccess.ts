import { useCurrentUser } from "@/hooks/useCurrentUser";
import { type AccessRow, accessRows, samePhone } from "./claudeAccess";
import { useClaudeConnections } from "./useClaudeAccess";
import { useMemberPhones } from "./useMemberPhones";
import type { OrgClaudeDraft } from "./useOrgClaude";

export type DraftAccess = {
  /** The member whose Claude is being connected. */
  ownerId: string | null;
  rows: Array<AccessRow>;
  allowed: Array<string>;
  /** The connection is already saved; whoever reaches it now stays as it is. */
  keepsSaved: boolean;
  /** That saved connection is off; the save turns it on again with the phones it has. */
  savedIsOff: boolean;
  error: Error | null;
};

/**
 * Who will reach the connection being saved: only the member whose Claude it is, unless the
 * admin switches them off. Saving again on the same line keeps the phones it has. Null while loading,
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
  const ownerId = draft.owner?.userId ?? userId ?? null;

  if (!choosing) {
    return null;
  }
  if (error) {
    return {
      ownerId,
      rows: [],
      allowed: [],
      keepsSaved: false,
      savedIsOff: false,
      error,
    };
  }
  if (!members.data || !connections.data) {
    return null;
  }
  const saved = connections.data.find(
    (c) => c.user_id === ownerId && c.integration_id === draft.lineId,
  );
  if (saved) {
    const allowed = saved.allowed_phones;
    const savedIsOff = !saved.active;
    return {
      ownerId,
      rows: [],
      allowed,
      keepsSaved: true,
      savedIsOff,
      error: null,
    };
  }
  const rows = accessRows(members.data, []);
  const allowed = rows
    .filter(
      (row) => row.userId === ownerId && (draft.access[ownerId ?? ""] ?? true),
    )
    .flatMap((row) => row.phone ?? []);
  return {
    ownerId,
    rows,
    allowed,
    keepsSaved: false,
    savedIsOff: false,
    error: null,
  };
}

/** The rows whose phone is allowed: what the save approves first. */
export function allowedRows(access: DraftAccess): Array<AccessRow> {
  return access.rows.filter(
    ({ phone }) => phone && access.allowed.some((a) => samePhone(a, phone)),
  );
}
