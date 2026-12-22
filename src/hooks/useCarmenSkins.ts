import { carmenCollaborationQueryOptions } from "@/lib/carmenSettingsQueryOptions";
import {
  buildVisibleCarmenSkins,
  carmenSkinsOptionsQueryKey,
  type CarmenSkinOption,
} from "@/lib/carmenVisibleSkins";
import { resolveCarmenSkinAvatarUrl } from "@/lib/carmenSkinAvatarUrl";
import { useCallback } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCurrentTenant } from "./useCurrentTenant";
import { setSessionSkin, useSessionSkin } from "@/lib/carmenSessionSkin";
import {
  readSkinAvatars,
  signProfileImage,
  type SkinAvatarMap,
  uploadProfileImage,
} from "@/lib/profileAvatars";
import { personaSkinAvatars } from "@/lib/personaSkinAvatars";
import { useActivePersona } from "@/components/carmen/personas/useActivePersona";
import { useCarmenAgentQuery } from "@/lib/carmenAgentQuery";
import { useCarmenAvatarStyle } from "./useCarmenAvatarStyle";
import { useCarmenMinimePack } from "./useCarmenMinimePack";
import { useCarmenSkinMetadataPatch } from "./useCarmenSkinMetadataPatch";
import {
  skinUploadOwner,
  withSkinUpload,
} from "../../supabase/functions/_shared/carmen/skin-uploads.ts";

export type { CarmenSkinOption };

/** Signs one skin upload; failures stay local so the skin list can still render. */
export async function signCarmenSkinAvatarForOptions(
  tenantId: string,
  slug: string,
  avatarPath: string | undefined,
): Promise<string | null | undefined> {
  try {
    return await signProfileImage(tenantId, avatarPath);
  } catch (error) {
    console.warn("Carmen skin avatar sign failed", {
      slug,
      reason: error instanceof Error ? error.name : "Error",
    });
    return undefined;
  }
}

/** Carmen's skins with per-skin avatars and the active skin, all tenant-scoped via Carmen's own agent row. */
export function useCarmenSkins({
  orgOnly = false,
}: {
  /** The org's own skin uploads, as the skin editor changes them, never a picked character's. */
  orgOnly?: boolean;
} = {}) {
  const { tenantId } = useCurrentTenant();
  const { packId } = useCarmenMinimePack();
  const { style } = useCarmenAvatarStyle();
  const agentQuery = useCarmenAgentQuery(tenantId);

  // Uploads go with the art shown: a pack's in the Mini Me style, else Carmen's.
  const owner = skinUploadOwner(style === "minime" ? packId : null);
  // A created character with its own picture shows its own skins.
  const persona = useActivePersona();
  const ownSkins = orgOnly ? null : personaSkinAvatars(persona);
  const skinAvatarsJson = JSON.stringify(
    ownSkins ?? readSkinAvatars(agentQuery.data?.metadata, owner),
  );
  const skinsQuery = useQuery({
    queryKey: carmenSkinsOptionsQueryKey(
      tenantId,
      style,
      style === "minime" ? packId : null,
      skinAvatarsJson,
    ),
    enabled: !!tenantId && agentQuery.isSuccess,
    ...carmenCollaborationQueryOptions(),
    queryFn: async (): Promise<Array<CarmenSkinOption>> => {
      if (!tenantId) {
        throw new Error("missing tenant");
      }
      const { data, error } = await supabase
        .from("ai_skills")
        .select("slug,name,description,scope")
        .eq("is_active", true)
        .or(`scope.eq.global,and(scope.eq.tenant,tenant_id.eq.${tenantId})`)
        .order("name");
      if (error) {
        throw error;
      }
      type Row = NonNullable<typeof data>[number] & { slug: string };
      const bySlug = new Map<string, Row>();
      // Tenant rows override the global skin with the same slug.
      for (const row of data ?? []) {
        if (!row.slug) {
          continue;
        }
        if (row.scope === "tenant" || !bySlug.has(row.slug)) {
          bySlug.set(row.slug, row as Row);
        }
      }
      const avatars = JSON.parse(skinAvatarsJson) as SkinAvatarMap;
      return Promise.all(
        [...bySlug.values()].map(async (r) => {
          const signedUrl = await signCarmenSkinAvatarForOptions(
            tenantId,
            r.slug,
            avatars[r.slug]?.avatarPath,
          );
          return {
            slug: r.slug,
            name: r.name,
            description: r.description ?? null,
            hasSkinUpload: !!signedUrl,
            avatarUrl: resolveCarmenSkinAvatarUrl(
              style,
              packId,
              r.slug,
              r.name,
              signedUrl,
            ),
          };
        }),
      );
    },
  });

  const patchMetadata = useCarmenSkinMetadataPatch(tenantId, agentQuery.data);

  const skins = skinsQuery.data ?? [];
  const activeSlug = useSessionSkin(tenantId);

  // Session-only choice: never written to Carmen's shared agent row.
  const setActiveSkin = useCallback(
    async (slug: string | null) => setSessionSkin(tenantId, slug),
    [tenantId],
  );

  const setSkinAvatar = useCallback(
    async (slug: string, file: File | null) => {
      if (!tenantId) {
        throw new Error("missing tenant");
      }
      const path = file
        ? await uploadProfileImage(tenantId, `skins/${slug}`, file)
        : null;
      await patchMetadata.mutateAsync((m) =>
        withSkinUpload(m, owner, slug, path),
      );
    },
    [tenantId, patchMetadata, owner],
  );

  const visibleSkins = buildVisibleCarmenSkins(skins, style, packId);
  return {
    skins,
    visibleSkins,
    activeSlug,
    isLoading: agentQuery.isLoading || skinsQuery.isLoading,
    setActiveSkin,
    setSkinAvatar,
    canEdit: !!agentQuery.data,
  };
}
