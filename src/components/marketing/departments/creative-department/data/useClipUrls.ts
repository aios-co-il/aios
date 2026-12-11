import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import type { StoryboardFrame } from "@/components/marketing/departments/creative/types";
import { signCreativeVideoPaths } from "@/components/marketing/departments/creative/videoScenesStore";

/** Signed clip URLs by frame id for the draft storyboard. */
export function useClipUrls(storyboardDraft: Array<StoryboardFrame>) {
  const clipPaths = useMemo(
    () =>
      storyboardDraft
        .map((frame) => frame.clipPath)
        .filter((path): path is string => !!path)
        .sort(),
    [storyboardDraft],
  );
  const { data: signedClips = {} } = useQuery({
    queryKey: ["creative-video-clip-urls", clipPaths.join(",")],
    enabled: clipPaths.length > 0,
    queryFn: () => signCreativeVideoPaths(clipPaths),
    staleTime: 30 * 60_000,
  });
  const clipUrls = useMemo(
    () =>
      Object.fromEntries(
        storyboardDraft.flatMap((frame) =>
          frame.clipPath && signedClips[frame.clipPath]
            ? [[frame.id, signedClips[frame.clipPath]]]
            : [],
        ),
      ),
    [storyboardDraft, signedClips],
  );

  return clipUrls;
}
