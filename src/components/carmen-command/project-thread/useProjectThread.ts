import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

const REFRESH_MS = 15_000;

/** Whose thread: a Claude project's, or the one with the user's own Claude in this org. */
export type ThreadWith = { routeId: string } | { ownClaudeOf: string };

/** Reads the thread as the signed-in user; the server shows each one only their own. */
function readThread(talksTo: ThreadWith, limit: number) {
  return "routeId" in talksTo
    ? supabase.rpc("carmen_project_thread", {
        p_route_id: talksTo.routeId,
        p_limit: limit,
      })
    : supabase.rpc("own_claude_thread", {
        p_tenant_id: talksTo.ownClaudeOf,
        p_limit: limit,
      });
}

/** The newest messages of the thread, from every channel. Re-read while it is on screen. */
export function useProjectThread(talksTo: ThreadWith, limit: number) {
  return useQuery({
    queryKey: ["carmen-project-thread", talksTo, limit],
    queryFn: async () => {
      const { data, error } = await readThread(talksTo, limit);
      if (error) {
        throw error;
      }
      return data;
    },
    placeholderData: keepPreviousData,
    refetchInterval: REFRESH_MS,
  });
}
