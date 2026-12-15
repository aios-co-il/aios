import { useEffect } from "react";
import {
  skipToken,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { subscribeWorkshopEvents } from "@/lib/workshopBridge";
import {
  filmInProductionMessage,
  isFilmInProduction,
} from "./filmInProduction";
import {
  applySceneEdit,
  type SceneTextPatch,
  type StoryboardScene,
} from "./storyboardScenes";
import { loadScenes, refreshStoryboardPage } from "./workshopScenesData";

export function scenesQueryKey(
  tenantId: string | undefined,
  projectId: string | null,
) {
  return ["workshop-scenes", tenantId, projectId] as const;
}

/**
 * The open project's storyboard, kept live: a scene Carmen changes (workshop_update_scene, a
 * new still or clip from the worker) reaches the grid without a refresh.
 */
export function useWorkshopScenes(
  tenantId: string | undefined,
  projectId: string | null,
) {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!tenantId || !projectId) {
      return;
    }
    const queryKey = scenesQueryKey(tenantId, projectId);
    function refresh() {
      return void queryClient.invalidateQueries({ queryKey });
    }
    const channel = supabase
      .channel(`workshop-scenes-${projectId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "marketing_video_scenes",
          filter: `item_id=eq.${projectId}`,
        },
        refresh,
      )
      .subscribe();
    const stop = subscribeWorkshopEvents((event) => {
      if (event.item_id === projectId) {
        refresh();
      }
    });
    return () => {
      stop();
      void supabase.removeChannel(channel);
    };
  }, [tenantId, projectId, queryClient]);

  return useQuery({
    queryKey: scenesQueryKey(tenantId, projectId),
    queryFn:
      tenantId && projectId ? () => loadScenes(tenantId, projectId) : skipToken,
  });
}

/**
 * Saves the texts the user changed on one scene (on-screen text, narration, dialogue). The card
 * shows them at once; a failed save puts the old texts back and says so. `edit`: the film is cut
 * from the user's materials (payload.workshop_edit), whose storyboard page shows no frame text.
 */
export function useEditSceneText(
  tenantId: string | undefined,
  projectId: string | null,
  edit = false,
) {
  const queryClient = useQueryClient();
  const queryKey = scenesQueryKey(tenantId, projectId);
  return useMutation({
    mutationFn: async ({
      sceneId,
      patch,
    }: {
      sceneId: string;
      patch: SceneTextPatch;
    }) => {
      // A text left out keeps its field (the function's null default).
      const { data: scene, error } = await supabase.rpc(
        "workshop_edit_scene_text",
        {
          p_scene_id: sceneId,
          p_overlay_text: patch.overlay_text,
          p_voiceover_text: patch.voiceover_text,
          p_dialogue: patch.dialogue,
        },
      );
      if (error) {
        throw error;
      }
      if (tenantId && projectId && scene?.id) {
        await refreshStoryboardPage(tenantId, projectId, scene, edit);
      }
    },
    onMutate: async ({ sceneId, patch }) => {
      await queryClient.cancelQueries({ queryKey });
      const before = queryClient.getQueryData<Array<StoryboardScene>>(queryKey);
      if (before) {
        queryClient.setQueryData(
          queryKey,
          applySceneEdit(before, sceneId, patch),
        );
      }
      return { before };
    },
    onError: (error, _vars, context) => {
      if (context?.before) {
        queryClient.setQueryData(queryKey, context.before);
      }
      toast.error(
        isFilmInProduction(error)
          ? filmInProductionMessage("את הטקסט")
          : "לא הצלחנו לשמור את הטקסט של הסצנה",
      );
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey }),
  });
}
