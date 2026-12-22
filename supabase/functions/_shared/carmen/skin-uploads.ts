/**
 * Skin images an organization uploaded, kept per character so one character's images never
 * replace another's built-in art. Carmen's uploads live in
 * ai_agents.metadata.visual_identity.skins[slug].avatarPath (as before); a Mini Me pack's
 * uploads (לילו) live in visual_identity.pack_skins[pack][slug].avatarPath.
 * Dependency-free, so the app imports the same rules.
 */
import { CLASSIC_MINIME_PACK, type MinimePackId } from "./minime-packs.ts";

/** Whose uploads a view shows: Carmen's, or a Mini Me pack's (not the classic renders). */
export type SkinUploadOwner =
  "carmen" | Exclude<MinimePackId, typeof CLASSIC_MINIME_PACK>;

export type SkinUploadMap = Record<string, { avatarPath: string }>;

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

/** The owner whose uploads go with the pack art a view shows; classic or no pack → Carmen. */
export function skinUploadOwner(
  packArtShown: MinimePackId | null,
): SkinUploadOwner {
  return !packArtShown || packArtShown === CLASSIC_MINIME_PACK
    ? "carmen"
    : packArtShown;
}

function ownerSkins(
  visualIdentity: Record<string, unknown>,
  owner: SkinUploadOwner,
): Record<string, unknown> {
  return owner === "carmen"
    ? asRecord(visualIdentity.skins)
    : asRecord(asRecord(visualIdentity.pack_skins)[owner]);
}

/** The owner's uploaded skin images by skin slug. */
export function readSkinUploads(
  metadata: unknown,
  owner: SkinUploadOwner = "carmen",
): SkinUploadMap {
  const skins = ownerSkins(asRecord(asRecord(metadata).visual_identity), owner);
  const out: SkinUploadMap = {};
  for (const [slug, value] of Object.entries(skins)) {
    const path = asRecord(value).avatarPath;
    if (typeof path === "string") {
      out[slug] = { avatarPath: path };
    }
  }
  return out;
}

/** The metadata with the owner's image for one skin set, or removed when path is null. */
export function withSkinUpload(
  metadata: Record<string, unknown>,
  owner: SkinUploadOwner,
  slug: string,
  path: string | null,
): Record<string, unknown> {
  const vi = { ...asRecord(metadata.visual_identity) };
  const map = { ...ownerSkins(vi, owner) };
  if (path) {
    map[slug] = { avatarPath: path };
  } else {
    delete map[slug];
  }
  if (owner === "carmen") {
    vi.skins = map;
  } else {
    vi.pack_skins = { ...asRecord(vi.pack_skins), [owner]: map };
  }
  return { ...metadata, visual_identity: vi };
}
