import { CARMEN_CHARACTER } from "@/lib/agentSeats";
import { CARMEN_ROLES } from "../../supabase/functions/_shared/carmen/skin-roles";
import type { CarmenAvatarStyle } from "@/hooks/useCarmenAvatarStyle";
import type { MinimePackId } from "../../supabase/functions/_shared/carmen/minime-packs";
import { resolveCarmenSkinAvatarUrl } from "@/lib/carmenSkinAvatarUrl";
export type CarmenSkinOption = {
  slug: string;
  name: string;
  description: string | null;
  avatarUrl?: string;
  hasSkinUpload?: boolean;
};

export function carmenSkinsOptionsQueryKey(
  tenantId: string | null | undefined,
  style: string,
  packId: unknown,
  skinAvatarsJson: string,
) {
  return [
    "carmen-skins-options",
    tenantId,
    style,
    packId,
    skinAvatarsJson,
  ] as const;
}

function visibleRoleAvatarUrl(
  match: CarmenSkinOption | undefined,
  style: CarmenAvatarStyle,
  packId: MinimePackId,
  roleSlug: string,
  roleName: string,
): string | undefined {
  const resolved =
    match?.avatarUrl ||
    resolveCarmenSkinAvatarUrl(style, packId, roleSlug, roleName);
  if (resolved) {
    return resolved;
  }
  if (style === "character" && roleSlug === "marketing_manager") {
    return CARMEN_CHARACTER;
  }
  return undefined;
}

/** The eleven main roles shown in the skin switcher and command center. */
export function buildVisibleCarmenSkins(
  skins: Array<CarmenSkinOption>,
  style: CarmenAvatarStyle,
  packId: MinimePackId,
): Array<CarmenSkinOption> {
  return CARMEN_ROLES.map((role) => {
    const match = skins.find((skin) => skin.slug === role.slug);
    return {
      slug: role.slug,
      name: role.name,
      description: match?.description ?? null,
      avatarUrl: visibleRoleAvatarUrl(
        match,
        style,
        packId,
        role.slug,
        role.name,
      ),
      hasSkinUpload: match?.hasSkinUpload,
    };
  });
}
