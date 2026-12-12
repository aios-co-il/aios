import type { BuiltinPersonaKey } from "../../../../supabase/functions/_shared/carmen/personas";
import type { CarmenPersona } from "./carmenPersonas";

/** Where a save goes: an update of a stored row, or a new row. */
export type SaveTarget =
  | { kind: "update"; rowId: string }
  | {
      kind: "insert";
      builtinKey: BuiltinPersonaKey | null;
      ownerUserId: string | null;
    };

/**
 * Where saving a character goes (AIO-576):
 * - saved for the org (owners and super admins): the org-level row, also when
 *   the owner has a personal version of the built-in;
 * - a character shared with the org is edited in place (only owners and super
 *   admins may; it has no personal version, so its key stays stable);
 * - the user's own row is updated;
 * - anything else, a built-in, becomes the user's own version.
 */
export function saveTarget(
  persona: CarmenPersona | null,
  forOrg: boolean,
  userId: string,
): SaveTarget {
  const sharedCreation = persona && !persona.builtinKey && persona.orgRowId;
  if (forOrg || sharedCreation) {
    return persona?.orgRowId
      ? { kind: "update", rowId: persona.orgRowId }
      : {
          kind: "insert",
          builtinKey: persona?.builtinKey ?? null,
          ownerUserId: null,
        };
  }
  if (persona?.rowId && persona.ownerUserId === userId) {
    return { kind: "update", rowId: persona.rowId };
  }
  return {
    kind: "insert",
    builtinKey: persona?.builtinKey ?? null,
    ownerUserId: userId,
  };
}

/**
 * Whether the user may open a character's editor: any built-in (an edit is
 * their own version), their own creations, and the org's shared creations only
 * for owners and super admins.
 */
export function canEditPersona(
  persona: CarmenPersona,
  userId: string | null | undefined,
  canManageOrg: boolean,
): boolean {
  return (
    Boolean(persona.builtinKey) ||
    persona.ownerUserId === userId ||
    canManageOrg
  );
}
