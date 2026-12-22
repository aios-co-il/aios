import { useCarmenSkins } from "./useCarmenSkins";
import { getSkinPortrait } from "@/lib/carmenSkinPortraits";
import { useQuery } from "@tanstack/react-query";
import { useCurrentTenant } from "./useCurrentTenant";
import { CARMEN_CHARACTER } from "@/lib/agentSeats";
import { useSessionSkin } from "@/lib/carmenSessionSkin";
import {
  readSkinAvatars,
  signProfileImage,
  signedProfileImageQueryOptions,
} from "@/lib/profileAvatars";
import { useActivePersona } from "@/components/carmen/personas/useActivePersona";
import { usePersonalDisplayName } from "@/components/carmen/personas/usePersonalDisplayName";
import { useCarmenAgentQuery } from "@/lib/carmenAgentQuery";
import { readAgentIdentity } from "../../supabase/functions/_shared/carmen/agent-identity.ts";
import {
  orgDefaultAssistantName,
  orgAssistantName,
  personalAssistantName,
} from "../../supabase/functions/_shared/carmen/assistant-name.ts";
import { useCarmenMinimePack } from "./useCarmenMinimePack";
import {
  minimePackMainUrl,
  minimePackPortraitUrl,
} from "../../supabase/functions/_shared/carmen/minime-packs.ts";
import { placeholderDataForTenantInQueryKey } from "@/lib/queryPlaceholderSameTenant";
import { useMemo } from "react";
import { skinUploadOwner } from "../../supabase/functions/_shared/carmen/skin-uploads.ts";
import {
  personaPicturePath,
  personaSkinAvatars,
} from "@/lib/personaSkinAvatars";

/** True only when the active session skin has a stored org upload (not the main Carmen avatar). */
export function carmenSkinHasUpload(
  skinPath: string | undefined,
  signedUrl: string | null | undefined,
): boolean {
  return !!skinPath && !!signedUrl;
}

export function useCarmenIdentity() {
  const { tenantId } = useCurrentTenant();
  const agentQuery = useCarmenAgentQuery(tenantId);
  const persona = useActivePersona();
  const customDisplayName = usePersonalDisplayName();
  const orgName = useMemo(
    () =>
      agentQuery.data
        ? orgAssistantName(agentQuery.data, tenantId)
        : orgDefaultAssistantName(tenantId),
    [agentQuery.data, tenantId],
  );
  // The org's character pack (לילו) replaces the built-in Carmen art, main and skins,
  // and brings its own uploaded skin images.
  const { packId } = useCarmenMinimePack();
  // A created character with its own picture brings its own skins instead.
  const ownPicture = personaPicturePath(persona);
  const skinAvatars = useMemo(
    () =>
      personaSkinAvatars(persona) ??
      readSkinAvatars(agentQuery.data?.metadata, skinUploadOwner(packId)),
    [persona, agentQuery.data?.metadata, packId],
  );
  const baseIdentity = useMemo(
    () =>
      agentQuery.data ? readAgentIdentity(agentQuery.data.metadata) : undefined,
    [agentQuery.data],
  );
  const mainAvatarPath = baseIdentity?.avatarPath?.startsWith(
    `${tenantId}/agent-avatars/`,
  )
    ? baseIdentity.avatarPath
    : undefined;
  const mainAvatarQuery = useQuery({
    queryKey: ["carmen-main-avatar-signed", tenantId, mainAvatarPath],
    enabled: !!tenantId && !!mainAvatarPath,
    ...signedProfileImageQueryOptions(),
    placeholderData: placeholderDataForTenantInQueryKey<string | null>(
      tenantId,
    ),
    retry: 3,
    queryFn: () => {
      if (!tenantId) {
        throw new Error("missing tenant");
      }
      return signProfileImage(tenantId, mainAvatarPath);
    },
  });
  const orgAvatarUrl = mainAvatarPath ? mainAvatarQuery.data : undefined;

  // The session's skin (this browser only) picks which avatar to show.
  const activeSkin = useSessionSkin(tenantId);
  const { skins } = useCarmenSkins();
  const activeName = skins.find((skin) => skin.slug === activeSkin)?.name;
  const packMain = minimePackMainUrl(packId) ?? undefined;
  const packPortrait =
    (activeSkin ? minimePackPortraitUrl(packId, activeSkin) : packMain) ??
    undefined;
  const defaultPortrait =
    packPortrait ?? getSkinPortrait(activeSkin, activeName);
  const skinPath =
    (activeSkin ? skinAvatars[activeSkin]?.avatarPath : undefined) ??
    ownPicture;
  const skinAvatar = useQuery({
    queryKey: ["carmen-skin-avatar", tenantId, skinPath],
    enabled: !!tenantId && !!skinPath,
    ...signedProfileImageQueryOptions(),
    placeholderData: placeholderDataForTenantInQueryKey<string | null>(
      tenantId,
    ),
    retry: 3,
    queryFn: () => {
      if (!tenantId) {
        throw new Error("missing tenant");
      }
      return signProfileImage(tenantId, skinPath);
    },
  });
  // A skin's own avatar wins over Carmen's base avatar while that skin is active.
  const identityPortrait =
    orgAvatarUrl || packMain || getSkinPortrait("carmen", undefined);
  const skinUploadUrl = skinPath ? skinAvatar.data : undefined;
  const image = skinUploadUrl || defaultPortrait || orgAvatarUrl;
  const portraitSignedStorage =
    tenantId && skinPath && skinUploadUrl
      ? { tenantId, path: skinPath }
      : tenantId && mainAvatarPath && orgAvatarUrl && !skinUploadUrl
        ? { tenantId, path: mainAvatarPath }
        : undefined;
  return {
    // The user's custom display name or picked character names the assistant for them; else the org's name (AIO-592).
    name: personalAssistantName(
      persona?.displayName,
      orgName,
      customDisplayName,
    ),
    orgName,
    image: image || CARMEN_CHARACTER,
    portraitSignedStorage,
    /** Skin upload only — org main avatar must not override Mini Me in chat. */
    custom: carmenSkinHasUpload(skinPath, skinUploadUrl),
    /** The picture is the pack's full-body character art (לילו), not a head-and-shoulders portrait. */
    packArt: ownPicture ? !!skinUploadUrl : !skinUploadUrl && !!packPortrait,
    /** The org Carmen identity image from settings, without the user's session skin. */
    identityPortrait: identityPortrait || CARMEN_CHARACTER,
    identityCustom:
      !!orgAvatarUrl && orgAvatarUrl !== getSkinPortrait("carmen", undefined),
    activeSkin,
  };
}
