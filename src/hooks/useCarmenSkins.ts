import { CARMEN_CHARACTER } from "@/lib/agentSeats";
import { CARMEN_ROLES } from "../../supabase/functions/_shared/carmen/skin-roles";
import { resolveCarmenSkinAvatarUrl } from "@/lib/carmenSkinAvatarUrl";
import { useCallback } from "react";
import { skipToken, useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCurrentTenant } from "./useCurrentTenant";
import { setSessionSkin, useSessionSkin } from "@/lib/carmenSessionSkin";
import {
  readSkinAvatars,
  signProfileImage,
  uploadProfileImage,
} from "@/lib/profileAvatars";
import { fetchCarmenAgent } from "@/lib/carmenAgent";
import { useCarmenAvatarStyle } from "./useCarmenAvatarStyle";
import { useCarmenMinimePack } from "./useCarmenMinimePack";
import { useCarmenSkinMetadataPatch } from "./useCarmenSkinMetadataPatch";

export type CarmenSkinOption = {
  slug: string;
  name: string;
  description: string | null;
  avatarUrl?: string;
};

/** Carmen's skins with per-skin avatars and the active skin, all tenant-scoped via Carmen's own agent row. */
export function useCarmenSkins() {
  const { tenantId } = useCurrentTenant();
  const { packId } = useCarmenMinimePack();
  const { orgStyle } = useCarmenAvatarStyle();
  const agentQuery = useQuery({
    queryKey: ["carmen-skins-agent", tenantId],
    queryFn: tenantId
      ? () => fetchCarmenAgent(tenantId, { activeOnly: false })
      : skipToken,
  });

  const skinsQuery = useQuery({
    queryKey: [
      "carmen-skins-options",
      tenantId,
      orgStyle,
      orgStyle === "minime" ? packId : null,
      JSON.stringify(readSkinAvatars(agentQuery.data?.metadata)),
    ],
    enabled: !!tenantId && agentQuery.isSuccess,
    queryFn: async (): Promise<Array<CarmenSkinOption>> => {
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
        [...bySlug.values()].map(async (r) => ({
          slug: r.slug,
          name: r.name,
          description: r.description ?? null,
          avatarUrl: resolveCarmenSkinAvatarUrl(
            orgStyle,
            packId,
            r.slug,
            r.name,
            await signProfileImage(tenantId!, avatars[r.slug]?.avatarPath),
          ),
        })),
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

  const visibleSkins = CARMEN_ROLES.map((role) => {
    const match = skins.find((skin) => skin.slug === role.slug);
    return {
      slug: role.slug,
      name: role.name,
      description: match?.description ?? null,
      avatarUrl:
        match?.avatarUrl ||
        resolveCarmenSkinAvatarUrl(orgStyle, packId, role.slug, role.name) ||
        (role.slug === "marketing_manager" ? CARMEN_CHARACTER : undefined),
    };
  });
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
