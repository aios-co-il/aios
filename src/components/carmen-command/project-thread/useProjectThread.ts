import { keepPreviousData, skipToken, useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

const REFRESH_MS = 15_000;

/**
 * The newest messages between the signed-in user and their own Claude project, from every
 * channel; the server refuses anyone but the project's owner. Re-read while it is on screen.
 */
export function useProjectThread(routeId: string | null, limit: number) {
  return useQuery({
    queryKey: ["carmen-project-thread", routeId, limit],
    queryFn: routeId
      ? async () => {
          const { data, error } = await supabase.rpc("carmen_project_thread", {
            p_route_id: routeId,
            p_limit: limit,
          });
          if (error) {
            throw error;
          }
          return data;
        }
      : skipToken,
    placeholderData: keepPreviousData,
    refetchInterval: REFRESH_MS,
  });
}
