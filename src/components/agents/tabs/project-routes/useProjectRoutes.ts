import {
  skipToken,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { CARMEN_PROJECT_ROUTES_AUTHENTICATED_SELECT } from "@/lib/carmenGrokClientSelect";

/** Browser-visible route row (no Vault secret id column). */
export type ProjectRouteRow = Omit<
  Database["public"]["Tables"]["carmen_project_routes"]["Row"],
  "grok_webhook_secret_id"
>;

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
            .select(CARMEN_PROJECT_ROUTES_AUTHENTICATED_SELECT)
            .eq("tenant_id", tenantId)
            .order("created_at");
          if (error) {
            throw error;
          }
          return (data ?? []) as unknown as Array<ProjectRouteRow>;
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
  // Every chat route of the signed-in owner: RLS keeps the update to their own rows.
  const setEngine = useMutation({
    mutationFn: async (engine: string) => {
      if (!tenantId) {
        throw new Error("לא נבחר ארגון");
      }
      const { error } = await supabase
        .from("carmen_project_routes")
        .update({ engine })
        .eq("tenant_id", tenantId)
        .eq("purpose", "chat");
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
  return { save, setActive, setEngine, remove };
}
