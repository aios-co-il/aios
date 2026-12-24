/**
 * Global Mini Me character packs (AIO-TBD). Organizations may choose a pack in
 * Settings → Branding; until then they keep the built-in WebP renders.
 */
import { getCarmenRole } from "./skin-roles.ts";
import { MEETING_BOT_SKIN } from "../meeting-bot/bot-picture.ts";
import { PACK_ASSETS } from "./minime-pack-assets.ts";

/** Built-in WebP renders; not stored in tenant_settings. */
export const CLASSIC_MINIME_PACK = "classic" as const;

/** The לילו (Lilo Mini Me) global pack. */
export const LILO_MINIME_PACK = "lilo" as const;

/** The זומי pack: a white figure with a green cape and a Z on its chest. */
export const ZUMI_MINIME_PACK = "zumi" as const;

/** Every pack id a setting may hold, classic included. */
const MINIME_PACK_IDS = [
  CLASSIC_MINIME_PACK,
  LILO_MINIME_PACK,
  ZUMI_MINIME_PACK,
] as const;

export type MinimePackId = (typeof MINIME_PACK_IDS)[number];

export const ORG_MINIME_PACK_SETTING_KEY = "carmen_minime_pack";

/** Every pack an organization may select, aside from the default classic renders. */
export const SELECTABLE_MINIME_PACKS = [
  {
    id: LILO_MINIME_PACK,
    label: "לילו",
    description: "מיני מי לילו — כדור לבן עם קוף כתום",
  },
  {
    id: ZUMI_MINIME_PACK,
    label: "זומי",
    description: "זומי — דמות לבנה עם גלימה ירוקה",
  },
] as const;

/** A stored pack id, or null for anything else. */
function asPackId(value: unknown): MinimePackId | null {
  return MINIME_PACK_IDS.find((id) => id === value) ?? null;
}

/** Reads tenant_settings `{ pack: "lilo" }`; absent or unknown → classic. */
export function parseOrgMinimePack(settingValue: unknown): MinimePackId {
  const pack = (settingValue as { pack?: unknown } | null | undefined)?.pack;
  return asPackId(pack) ?? CLASSIC_MINIME_PACK;
}

/** True for the לילו name, in Hebrew or English. */
export function isLiloName(name: string | null | undefined): boolean {
  const trimmed = name?.trim().toLowerCase();
  return trimmed === "לילו" || trimmed === "lilo";
}

/** True for the זומי name, in Hebrew or English. */
export function isZumiName(name: string | null | undefined): boolean {
  const trimmed = name?.trim().toLowerCase();
  return trimmed === "זומי" || trimmed === "zumi";
}

/** The pack a character's name draws with by default, or classic. */
function namedPack(name: string | null | undefined): MinimePackId {
  if (isLiloName(name)) {
    return LILO_MINIME_PACK;
  }
  return isZumiName(name) ? ZUMI_MINIME_PACK : CLASSIC_MINIME_PACK;
}

/**
 * The org's pack: the one the owner picked in Settings → Branding, else the
 * pack of the org assistant's name (לילו, זומי), else classic.
 */
export function orgMinimePack(
  settingValue: unknown,
  orgAssistantName: string | null | undefined,
): MinimePackId {
  const pack = (settingValue as { pack?: unknown } | null | undefined)?.pack;
  return asPackId(pack) ?? namedPack(orgAssistantName);
}

/**
 * The pack a picked built-in character draws with, or null to keep the org's
 * pack: לילו and זומי draw as their own packs, and Carmen and the Mini Me keep their
 * own built-in art, so each character looks the same in every org.
 */
export function personaMinimePack(
  builtinKey: string | null | undefined,
): MinimePackId | null {
  if (builtinKey === "lilo") {
    return LILO_MINIME_PACK;
  }
  if (builtinKey === "zumi") {
    return ZUMI_MINIME_PACK;
  }
  return builtinKey === "carmen" || builtinKey === "minime"
    ? CLASSIC_MINIME_PACK
    : null;
}

/** Role slug used to look up a pack file (members may map to another role). */
export function minimePackRoleSlug(
  skinSlug: string | undefined | null,
): string | null {
  if (!skinSlug) {
    return null;
  }
  const packMember = PACK_ASSETS[LILO_MINIME_PACK].memberRole[skinSlug];
  if (packMember) {
    return packMember;
  }
  const role = getCarmenRole(skinSlug);
  return role?.slug ?? skinSlug;
}

/**
 * Public URL of one skin in a pack, or null when the pack has no art for that skin.
 */
export function minimePackPortraitUrl(
  packId: MinimePackId,
  skinSlug: string | undefined | null,
): string | null {
  if (packId === CLASSIC_MINIME_PACK) {
    return null;
  }
  const assets = PACK_ASSETS[packId];
  const roleSlug = minimePackRoleSlug(skinSlug);
  if (!roleSlug) {
    return null;
  }
  const file = assets.roleFiles[roleSlug];
  return file ? `${assets.assetRoot}/${file}` : null;
}

/** The pack's main character (the marketing manager art), or null for classic. */
export function minimePackMainUrl(packId: MinimePackId): string | null {
  return minimePackPortraitUrl(packId, "marketing_manager");
}

/** Zoom / meeting bot tile when the org uses a pack (PR #2312 may read this path). */
export function minimePackMeetingBotUrl(packId: MinimePackId): string | null {
  return (
    minimePackPortraitUrl(packId, "meeting_bot") ??
    minimePackPortraitUrl(packId, MEETING_BOT_SKIN)
  );
}
