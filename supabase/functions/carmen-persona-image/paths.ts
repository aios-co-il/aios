/**
 * Where a character's pictures live: the private entity-attachments bucket,
 * under the character's org (`<tenant>/agent-avatars/personas/...`), the folder
 * the bucket policy scopes to that org's members and the app already signs.
 */

export const PERSONA_IMAGE_BUCKET = "entity-attachments";

/** The org's folder for character pictures. */
export const personaFolder = (tenantId: string) =>
  `${tenantId}/agent-avatars/personas/`;

/** A new picture offered while the character is being made. */
export const draftPicturePath = (tenantId: string) =>
  `${personaFolder(tenantId)}drafts/${crypto.randomUUID()}.png`;

/** One role skin of a saved character. */
export const skinPicturePath = (
  tenantId: string,
  personaId: string,
  slug: string,
) =>
  `${personaFolder(tenantId)}${personaId}/${slug}-${crypto.randomUUID()}.png`;

/** Whether a stored path is a character picture of this org. */
export const isOrgPersonaPicture = (
  tenantId: string,
  path: unknown,
): path is string =>
  typeof path === "string" &&
  path.startsWith(personaFolder(tenantId)) &&
  !path.includes("..");
