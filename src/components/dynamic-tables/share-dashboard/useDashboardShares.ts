import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import { buildDefaultShareToken } from "@/lib/share-slug";

/** Postgres unique_violation: another share already uses this slug. */
const DUPLICATE_SLUG = "23505";

/**
 * A dashboard's share links (read while the dialog is open) and their
 * create, toggle, rename and delete mutations. `onSlugSaved` runs after a
 * rename succeeds.
 */
export function useDashboardShares(
  dashboard: { id: string; name: string; tenantId: string },
  open: boolean,
  onSlugSaved: () => void,
) {
  const queryClient = useQueryClient();
  const sharesKey = ["dashboard-shares", dashboard.id];

  /** Re-reads the share links after a change. */
  function refresh() {
    queryClient.invalidateQueries({ queryKey: sharesKey });
  }

  const { data: meta } = useQuery({
    queryKey: ["dashboard-share-meta", dashboard.id],
    queryFn: () => fetchShareMeta(dashboard.id, dashboard.tenantId),
    enabled: open,
  });

  const sharesQuery = useQuery({
    queryKey: sharesKey,
    queryFn: () => fetchShares(dashboard.id),
    enabled: open,
  });

  const createShare = useMutation({
    mutationFn: async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        throw new Error("Not authenticated");
      }
      const { data, error } = await supabase
        .from("dashboard_shares")
        .insert({
          dashboard_id: dashboard.id,
          tenant_id: meta?.tenantId || dashboard.tenantId,
          created_by: user.id,
          allowed_emails: [],
          share_token: buildDefaultShareToken({
            website: meta?.website ?? null,
            fallbackName: dashboard.name,
            defaultPrefix: "dashboard",
          }),
        })
        .select()
        .single();
      if (error) {
        throw error;
      }
      return data;
    },
    onSuccess: () => {
      refresh();
      toast.success("קישור שיתוף נוצר בהצלחה");
    },
    onError: () => toast.error("שגיאה ביצירת קישור"),
  });

  const toggleActive = useMutation({
    mutationFn: (input: { shareId: string; isActive: boolean }) =>
      updateShare(input.shareId, { is_active: input.isActive }),
    onSuccess: () => {
      refresh();
      toast.success("הקישור עודכן");
    },
  });

  const updateSlug = useMutation({
    mutationFn: (input: { shareId: string; slug: string }) =>
      updateShare(input.shareId, { share_token: input.slug }),
    onSuccess: () => {
      refresh();
      toast.success("הסלאג עודכן");
      onSlugSaved();
    },
    onError: (err: { code?: string } | null) => {
      toast.error(
        err?.code === DUPLICATE_SLUG
          ? "הסלאג הזה כבר תפוס, בחר אחר"
          : "שגיאה בעדכון הסלאג",
      );
    },
  });

  const deleteShare = useMutation({
    mutationFn: async (shareId: string) => {
      const { error } = await supabase
        .from("dashboard_shares")
        .delete()
        .eq("id", shareId);
      if (error) {
        throw error;
      }
    },
    onSuccess: () => {
      refresh();
      toast.success("הקישור נמחק");
    },
  });

  return { sharesQuery, createShare, toggleActive, updateSlug, deleteShare };
}

/**
 * The dashboard's home tenant and its client's website (for the default slug).
 * Shares are stored under the dashboard's tenant, not the UI tenant, so MC can
 * manage DMM-hosted DMM-MC dashboards without a second orphan share row.
 */
async function fetchShareMeta(dashboardId: string, fallbackTenantId: string) {
  const { data: dash } = await supabase
    .from("crm_dashboards")
    .select("client_id, tenant_id")
    .eq("id", dashboardId)
    .maybeSingle();
  let website: string | null = null;
  if (dash?.client_id) {
    const { data: client } = await supabase
      .from("clients")
      .select("website")
      .eq("id", dash.client_id)
      .maybeSingle();
    website = client?.website ?? null;
  }
  return { tenantId: dash?.tenant_id || fallbackTenantId, website };
}

/** A dashboard's share links, newest first. */
async function fetchShares(dashboardId: string) {
  const { data, error } = await supabase
    .from("dashboard_shares")
    .select("*")
    .eq("dashboard_id", dashboardId)
    .order("created_at", { ascending: false });
  if (error) {
    throw error;
  }
  return data || [];
}

/** Writes share columns with a fresh updated_at. */
async function updateShare(
  shareId: string,
  changes: { is_active?: boolean; share_token?: string },
) {
  const { error } = await supabase
    .from("dashboard_shares")
    .update({ ...changes, updated_at: new Date().toISOString() })
    .eq("id", shareId);
  if (error) {
    throw error;
  }
}
