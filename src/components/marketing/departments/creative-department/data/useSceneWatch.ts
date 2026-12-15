import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/** Refetches storyboards when the render worker changes the selected video project's scenes. */
export function useSceneWatch(
  tenantId: string,
  selectedId: string | null,
  projectType: string,
) {
  const queryClient = useQueryClient();
  // Scene status and clips change from the render worker; refetch when they do.
  const watchScenes = !!selectedId && projectType === "video";
  useEffect(() => {
    if (!watchScenes || !selectedId) {
      return;
    }
    const channel = supabase
      .channel(`creative-video-scenes-${selectedId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "marketing_video_scenes",
          filter: `item_id=eq.${selectedId}`,
        },
        () => {
          void queryClient.invalidateQueries({
            queryKey: ["creative-video-scenes", tenantId],
          });
        },
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [watchScenes, selectedId, tenantId, queryClient]);
}
