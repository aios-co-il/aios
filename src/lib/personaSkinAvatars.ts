import type { SkinAvatarMap } from "@/lib/profileAvatars";

/** What a picked character brings for its pictures. */
interface PicturedPersona {
  look: string;
  imagePath: string | null;
  skinPaths: Record<string, string>;
}

/** The picked character's own picture, when it is a created character drawn in the illustrated look. */
export function personaPicturePath(
  persona: PicturedPersona | null | undefined,
): string | undefined {
  return persona?.look === "character" && persona.imagePath
    ? persona.imagePath
    : undefined;
}

/** The picked character's role skins as skin avatars, or null to use the org's uploads. */
export function personaSkinAvatars(
  persona: PicturedPersona | null | undefined,
): SkinAvatarMap | null {
  if (!persona || !personaPicturePath(persona)) {
    return null;
  }
  return Object.fromEntries(
    Object.entries(persona.skinPaths).map(([slug, avatarPath]) => [
      slug,
      { avatarPath },
    ]),
  );
}
