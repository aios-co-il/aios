import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { FeedRecording } from "./types";

async function signedUrl(path: string | null, expiresIn: number) {
  if (!path) {
    return null;
  }
  const { data } = await supabase.storage
    .from("recordings")
    .createSignedUrl(path, expiresIn);
  return data?.signedUrl ?? null;
}

/** Signed thumbnail URL (12 hours), cached for an hour. */
export function useRecordingThumbnail(rec: FeedRecording) {
  return useQuery({
    queryKey: ["recording-thumb", rec.thumbnail_path],
    queryFn: () => signedUrl(rec.thumbnail_path, 60 * 60 * 12),
    enabled: !!rec.thumbnail_path,
    staleTime: 60 * 60 * 1000,
  }).data;
}

/** Signed file URL (1 hour), fetched only while the player is open. */
export function useRecordingPlayback(rec: FeedRecording, playOpen: boolean) {
  return useQuery({
    queryKey: ["recording-play", rec.file_path],
    queryFn: () => signedUrl(rec.file_path, 3600),
    enabled: playOpen && !!rec.file_path,
  }).data;
}
