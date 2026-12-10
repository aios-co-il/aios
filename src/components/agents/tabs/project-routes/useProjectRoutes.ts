import {
  skipToken,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

export type ProjectRouteRow =
  Database["public"]["Tables"]["carmen_project_routes"]["Row"];

/** The fields the form edits. */
export type ProjectRouteDraft = Pick<
  ProjectRouteRow,
  | "trigger_word"
  | "label"
  | "emoji"
  | "aliases"
  | "description"
  | "cloud_session_id"
  | "claude_project_id"
  | "allowed_phones"
  | "allowed_groups"
  | "is_default"
>;

/**
 * Unsets the owner's other default route in this org, so the one being saved can be the
 * default (one per owner, aios#1736). RLS limits the update to the signed-in owner's rows.
 */
async function clearOtherDefaults(tenantId: string, keepId: string | null) {
  let query = supabase
    .from("carmen_project_routes")
    .update({ is_default: false })
    .eq("tenant_id", tenantId)
    .eq("is_default", true);
  if (keepId) {
    query = query.neq("id", keepId);
  }
  const { error } = await query;
  if (error) {
    throw error;
  }
}

/** The query key of one org's routes. */
function routesKey(tenantId: string | null) {
  return ["carmen-project-routes", tenantId];
}

/**
 * The signed-in super admin's own Claude projects in this org (carmen_project_routes,
 * aios#1624). RLS shows each super admin only their own rows and nobody else any.
 */
export function useProjectRoutes(tenantId: string | null) {
  return useQuery({
    queryKey: routesKey(tenantId),
    queryFn: tenantId
      ? async () => {
          const { data, error } = await supabase
            .from("carmen_project_routes")
            .select("*")
            .eq("tenant_id", tenantId)
            .order("created_at");
          if (error) {
            throw error;
          }
          return data ?? [];
        }
      : skipToken,
  });
}

/** Adds, changes, switches and removes routes; a write RLS refuses is the error. */
export function useProjectRouteMutations(tenantId: string | null) {
  const queryClient = useQueryClient();
  /** Reloads the list after a write. */
  function refresh() {
    return queryClient.invalidateQueries({ queryKey: routesKey(tenantId) });
  }

  const save = useMutation({
    mutationFn: async (args: {
      id: string | null;
      draft: ProjectRouteDraft;
    }) => {
      if (!tenantId) {
        throw new Error("לא נבחר ארגון");
      }
      if (args.draft.is_default) {
        await clearOtherDefaults(tenantId, args.id);
      }
      const { error } = args.id
        ? await supabase
            .from("carmen_project_routes")
            .update(args.draft)
            .eq("id", args.id)
        : await supabase
            .from("carmen_project_routes")
            .insert({ ...args.draft, tenant_id: tenantId });
      if (error) {
        throw error;
      }
    },
    onSuccess: refresh,
  });
  const setActive = useMutation({
    mutationFn: async (args: { id: string; active: boolean }) => {
      const { error } = await supabase
        .from("carmen_project_routes")
        .update({ active: args.active })
        .eq("id", args.id);
      if (error) {
        throw error;
      }
    },
    onSuccess: refresh,
  });
  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("carmen_project_routes")
        .delete()
        .eq("id", id);
      if (error) {
        throw error;
      }
    },
    onSuccess: refresh,
  });
  return { save, setActive, remove };
}
