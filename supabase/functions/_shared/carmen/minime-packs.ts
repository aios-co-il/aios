/**
 * Global Mini Me character packs (AIO-TBD). Organizations may choose a pack in
 * Settings → Branding; until then they keep the built-in WebP renders.
 */
import { getCarmenRole } from "./skin-roles.ts";
import { MEETING_BOT_SKIN } from "../meeting-bot/bot-picture.ts";

/** Built-in WebP renders; not stored in tenant_settings. */
export const CLASSIC_MINIME_PACK = "classic" as const;

/** The לילו (Lilo Mini Me) global pack. */
export const LILO_MINIME_PACK = "lilo" as const;

export type MinimePackId = typeof CLASSIC_MINIME_PACK | typeof LILO_MINIME_PACK;

export const ORG_MINIME_PACK_SETTING_KEY = "carmen_minime_pack";

/** Every pack an organization may select, aside from the default classic renders. */
export const SELECTABLE_MINIME_PACKS = [
  {
    id: LILO_MINIME_PACK,
    label: "לילו",
    description: "מיני מי לילו — כדור לבן עם קוף כתום",
  },
] as const;

type PackAssets = {
  readonly assetRoot: string;
  /** Carmen role slug → file name under assetRoot. */
  readonly roleFiles: Readonly<Partial<Record<string, string>>>;
  /** Skill slug that shares another role's asset. */
  readonly memberRole: Readonly<Record<string, string>>;
};

const PACK_ASSETS: Record<
  Exclude<MinimePackId, typeof CLASSIC_MINIME_PACK>,
  PackAssets
> = {
  [LILO_MINIME_PACK]: {
    assetRoot: "/brand/minime-packs/lilo",
    roleFiles: {
      marketing_manager: "marketing_manager.webp",
      copywriter: "copywriter.webp",
      video_director: "video_director.webp",
      creative_direct: "creative_direct.webp",
      video_editor: "video_editor.webp",
      web_builder: "web_builder.webp",
      automator: "automator.webp",
      cfo: "cfo.webp",
      campaigner: "campaigner.webp",
      seo: "seo.webp",
      analyst: "analyst.webp",
      meeting_bot: "meeting_bot.jpg",
    },
    memberRole: {
      creative_studio: "creative_direct",
    },
  },
};

/** Reads tenant_settings `{ pack: "lilo" }`; absent or unknown → classic. */
export function parseOrgMinimePack(settingValue: unknown): MinimePackId {
  if (!settingValue || typeof settingValue !== "object") {
    return CLASSIC_MINIME_PACK;
  }
  const pack = (settingValue as { pack?: unknown }).pack;
  return pack === LILO_MINIME_PACK ? LILO_MINIME_PACK : CLASSIC_MINIME_PACK;
}

/** True for the לילו name, in Hebrew or English. */
export function isLiloName(name: string | null | undefined): boolean {
  const trimmed = name?.trim().toLowerCase();
  return trimmed === "לילו" || trimmed === "lilo";
}

/**
 * The org's pack: the one the owner picked in Settings → Branding, else לילו
 * when the org's assistant is named לילו, else classic.
 */
export function orgMinimePack(
  settingValue: unknown,
  orgAssistantName: string | null | undefined,
): MinimePackId {
  const pack = (settingValue as { pack?: unknown } | null | undefined)?.pack;
  if (pack === LILO_MINIME_PACK || pack === CLASSIC_MINIME_PACK) {
    return pack;
  }
  return isLiloName(orgAssistantName) ? LILO_MINIME_PACK : CLASSIC_MINIME_PACK;
}

/**
 * The pack a picked built-in character draws with, or null to keep the org's
 * pack: לילו draws as the לילו pack, and Carmen and the Mini Me keep their
 * own built-in art, so each character looks the same in every org.
 */
export function personaMinimePack(
  builtinKey: string | null | undefined,
): MinimePackId | null {
  if (builtinKey === "lilo") {
    return LILO_MINIME_PACK;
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
