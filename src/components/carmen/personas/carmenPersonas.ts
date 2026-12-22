import type { Tables } from "@/integrations/supabase/types";
import {
  BUILTIN_PERSONA_KEYS,
  BUILTIN_PERSONAS,
  type BuiltinPersonaKey,
  type PersonaProfile,
  isBuiltinPersonaKey,
  personaFromRow,
} from "../../../../supabase/functions/_shared/carmen/personas";

/** An assistant character as the app shows and edits it. */
export interface CarmenPersona extends PersonaProfile {
  /** A built-in key, or the `carmen_personas` row id of a created character. */
  key: string;
  builtinKey: BuiltinPersonaKey | null;
  /** The stored row, when the org edited a built-in or created the character. */
  rowId: string | null;
  /** Set when the character belongs to one user; null means shared with the org. */
  ownerUserId: string | null;
  /** The org-level row behind this card (a built-in's org edit, or a shared character). */
  orgRowId: string | null;
  /** The org's display name for a built-in, even when the user has their own version. */
  orgDisplayName?: string;
  /** The picture a created character was made from (`<tenant>/agent-avatars/personas/...`), or null. */
  imagePath: string | null;
  /** Role skin slug -> picture path, made from `imagePath` in its style. */
  skinPaths: Record<string, string>;
}

export type PersonaRow = Tables<"carmen_personas">;

export { canEditPersona, saveTarget, type SaveTarget } from "./personaAccess";

/** The fields a user edits; the key and ownership come from where it is saved. */
export type PersonaDraft = PersonaProfile & {
  /** A created character's new picture; left out when unchanged, and for a built-in. */
  imagePath?: string | null;
};

/**
 * The characters a user can pick: each built-in as the user's own version, else
 * the org's edit, else its defaults; then the org's shared characters and the
 * user's own. Rows of other users (a super admin reads them all) are left out.
 */
export function mergePersonas(
  rows: Array<PersonaRow>,
  userId: string | null,
): Array<CarmenPersona> {
  const visible = rows.filter(
    (row) => row.owner_user_id === null || row.owner_user_id === userId,
  );
  const builtins = BUILTIN_PERSONA_KEYS.map((key) => {
    const own = visible.find(
      (item) => item.builtin_key === key && item.owner_user_id !== null,
    );
    const org = visible.find(
      (item) => item.builtin_key === key && item.owner_user_id === null,
    );
    const row = own ?? org;
    const orgRowId = org?.id ?? null;
    const orgDisplayName = org
      ? personaFromRow(org).displayName
      : BUILTIN_PERSONAS[key].displayName;
    return row
      ? {
          ...personaFromRow(row),
          ...stored(row),
          key,
          builtinKey: key,
          orgRowId,
          orgDisplayName,
        }
      : {
          ...BUILTIN_PERSONAS[key],
          key,
          builtinKey: key,
          rowId: null,
          ownerUserId: null,
          orgRowId,
          orgDisplayName,
          imagePath: null,
          skinPaths: {},
        };
  });
  const created = visible
    .filter((row) => !isBuiltinPersonaKey(row.builtin_key))
    .map((row) => ({
      ...personaFromRow(row),
      ...stored(row),
      key: row.id,
      builtinKey: null,
      orgRowId: row.owner_user_id === null ? row.id : null,
    }));
  return [...builtins, ...created];
}

/** The picked character, or null when the user has not picked one (or it is gone). */
export function findPersona(
  personas: Array<CarmenPersona>,
  key: string | null | undefined,
): CarmenPersona | null {
  return personas.find((persona) => persona.key === key) ?? null;
}

/** Splits a comma-separated input into call words, without blanks or repeats. */
export function parseCallWords(input: string): Array<string> {
  const words = input
    .split(/[,،\n]/)
    .map((word) => word.trim())
    .filter(Boolean);
  return [...new Set(words)].slice(0, 10);
}

/** Where a stored character lives, and its pictures. */
function stored(row: PersonaRow) {
  return {
    rowId: row.id,
    ownerUserId: row.owner_user_id,
    imagePath: row.image_path,
    skinPaths: skinPathsOf(row.skin_paths),
  };
}

/** The stored skin pictures, without anything that is not a slug -> path pair. */
function skinPathsOf(value: unknown): Record<string, string> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return {};
  }
  return Object.fromEntries(
    Object.entries(value).filter(
      (entry): entry is [string, string] => typeof entry[1] === "string",
    ),
  );
}
