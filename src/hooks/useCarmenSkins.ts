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
  uploadProfileImage,
} from "@/lib/profileAvatars";
import { useCarmenAgentQuery } from "@/lib/carmenAgentQuery";
import { useCarmenAvatarStyle } from "./useCarmenAvatarStyle";
import { useCarmenMinimePack } from "./useCarmenMinimePack";
import { useCarmenSkinMetadataPatch } from "./useCarmenSkinMetadataPatch";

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
export function useCarmenSkins() {
  const { tenantId } = useCurrentTenant();
  const { packId } = useCarmenMinimePack();
  const { style } = useCarmenAvatarStyle();
  const agentQuery = useCarmenAgentQuery(tenantId);

  const skinAvatarsJson = JSON.stringify(
    readSkinAvatars(agentQuery.data?.metadata),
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
      const avatars = readSkinAvatars(agentQuery.data?.metadata);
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
            hasSkinUpload: !!avatars[r.slug]?.avatarPath,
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
      await patchMetadata.mutateAsync((m) => {
        const rawVi = m.visual_identity;
        const vi =
          rawVi && typeof rawVi === "object" && !Array.isArray(rawVi)
            ? { ...(rawVi as Record<string, unknown>) }
            : {};
        const rawSkins = vi.skins;
        const map =
          rawSkins && typeof rawSkins === "object" && !Array.isArray(rawSkins)
            ? { ...(rawSkins as Record<string, { avatarPath?: string }>) }
            : {};
        if (path) {
          map[slug] = { avatarPath: path };
        } else {
          delete map[slug];
        }
        return { ...m, visual_identity: { ...vi, skins: map } };
      });
    },
    [tenantId, patchMetadata],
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
