import { useMemo } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { useCurrentTenant } from "@/hooks/useCurrentTenant";
import { type MenuItem, useMenuItems } from "@/hooks/useMenuItems";
import { supabase } from "@/integrations/supabase/client";
import {
  type MenuModule,
  type MenuTabId,
  buildParentMenuKey,
} from "@/lib/menuStructure";

import { buildSitemap } from "../sitemap/buildSitemap";

export function useSitemap() {
  const { tenantId } = useCurrentTenant();
  const { menuItems } = useMenuItems();
  const qc = useQueryClient();

  const data = useMemo(() => buildSitemap(menuItems), [menuItems]);

  const upsertOverride = useMutation({
    mutationFn: async (input: {
      menu_key: string;
      original_label: string;
      route: string;
      patch: Partial<
        Pick<
          MenuItem,
          | "custom_label"
          | "is_visible"
          | "sort_order"
          | "parent_menu_key"
          | "icon"
        >
      >;
    }) => {
      if (!tenantId) {
        throw new Error("No tenant");
      }
      const existing = menuItems.find((m) => m.menu_key === input.menu_key);
      if (existing) {
        const { error } = await supabase
          .from("menu_items")
          .update({ ...input.patch, updated_at: new Date().toISOString() })
          .eq("id", existing.id);
        if (error) {
          throw error;
        }
      } else {
        const { error } = await supabase.from("menu_items").insert({
          tenant_id: tenantId,
          menu_key: input.menu_key,
          original_label: input.original_label,
          route: input.route,
          is_visible: true,
          sort_order: 0,
          ...input.patch,
        });
        if (error) {
          throw error;
        }
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["menu-items", tenantId] });
    },
    onError: (err: Error) => {
      toast.error("שגיאה בשמירת השינוי", { description: err?.message });
    },
  });

  return {
    columns: data.columns,
    overlay: data.overlay,
    isReady: !!tenantId,
    renameSection: (tabId: MenuTabId, sectionLabel: string, newLabel: string) =>
      upsertOverride.mutateAsync({
        menu_key: `section:${tabId}:${sectionLabel}`,
        original_label: sectionLabel,
        route: "#",
        patch: { custom_label: newLabel.trim() || null },
      }),
    renameTab: (tabId: MenuTabId, newLabel: string) =>
      upsertOverride.mutateAsync({
        menu_key: `tab:${tabId}`,
        original_label: tabId,
        route: "#",
        patch: { custom_label: newLabel.trim() || null },
      }),
    renameModule: (mod: MenuModule, newLabel: string) =>
      upsertOverride.mutateAsync({
        menu_key: mod.key,
        original_label: mod.label,
        route: mod.route,
        patch: { custom_label: newLabel.trim() || null },
      }),
    moveModule: (
      mod: MenuModule,
      target: { tabId: MenuTabId; sectionLabel: string } | null,
    ) =>
      upsertOverride.mutateAsync({
        menu_key: mod.key,
        original_label: mod.label,
        route: mod.route,
        patch: {
          parent_menu_key: target
            ? buildParentMenuKey(target.tabId, target.sectionLabel)
            : null,
        },
      }),
    toggleVisibility: (mod: MenuModule, current: boolean) =>
      upsertOverride.mutateAsync({
        menu_key: mod.key,
        original_label: mod.label,
        route: mod.route,
        patch: { is_visible: !current },
      }),
  };
}
