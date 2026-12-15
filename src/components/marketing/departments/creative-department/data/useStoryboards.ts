import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import type {
  CreativeItem,
  StoryboardFrame,
} from "@/components/marketing/departments/creative/types";
import { getProjectType } from "@/components/marketing/departments/creative/utils";
import { fetchVideoStoryboards } from "@/components/marketing/departments/creative/videoScenesStore";

const NO_STORYBOARDS: Record<string, Array<StoryboardFrame>> = {};
export const NO_FRAMES: Array<StoryboardFrame> = [];

/** Storyboards of every video project in the list, and the selected one's frames. */
export function useStoryboards(
  tenantId: string,
  items: Array<CreativeItem>,
  selectedId: string | null,
) {
  // Sorted so a save (which reorders items by updated_at) keeps the same query key.
  const videoItemIds = useMemo(
    () =>
      items
        .filter((item) => getProjectType(item.payload) === "video")
        .map((item) => item.id)
        .sort(),
    [items],
  );
  const { data: storyboards = NO_STORYBOARDS, isPending: loadingScenes } =
    useQuery({
      queryKey: ["creative-video-scenes", tenantId, videoItemIds.join(",")],
      enabled: videoItemIds.length > 0,
      queryFn: () => fetchVideoStoryboards(tenantId, videoItemIds),
      // A new project changes the key; keep showing the loaded storyboards meanwhile.
      placeholderData: (previous) => previous,
    });
  const storyboard = useMemo(
    () => (selectedId ? storyboards[selectedId] : undefined) ?? NO_FRAMES,
    [storyboards, selectedId],
  );
  return { storyboards, loadingScenes, storyboard };
}
