import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { PlayerDialog } from "@/components/recordings/card/PlayerDialog";
import type { FeedRecording } from "@/components/recordings/RecordingCard";

function groupIds(rec: FeedRecording): Array<string> {
  return (rec._group || [rec]).map((r) => r.id);
}

/** Opens the player when the URL contains `?recording=<id>`. */
export function useRecordingPlaybackDeepLink(recordings: Array<FeedRecording>) {
  const [searchParams, setSearchParams] = useSearchParams();
  const [deepLinkRec, setDeepLinkRec] = useState<FeedRecording | null>(null);
  const [deepLinkPlayOpen, setDeepLinkPlayOpen] = useState(false);

  useEffect(() => {
    const targetId = searchParams.get("recording");
    if (!targetId || recordings.length === 0) {
      return;
    }
    const hit = recordings.find(
      (r) => r.id === targetId || groupIds(r).includes(targetId),
    );
    if (!hit) {
      return;
    }
    setDeepLinkRec(hit);
    setDeepLinkPlayOpen(true);
    const next = new URLSearchParams(searchParams);
    next.delete("recording");
    setSearchParams(next, { replace: true });
  }, [recordings, searchParams, setSearchParams]);

  const closeDeepLinkPlayer = (open: boolean) => {
    setDeepLinkPlayOpen(open);
    if (!open) {
      setDeepLinkRec(null);
    }
  };

  return {
    deepLinkRec,
    deepLinkPlayOpen,
    closeDeepLinkPlayer,
  };
}

export function RecordingPlaybackDeepLinkPlayer({
  recordings,
}: {
  recordings: Array<FeedRecording>;
}) {
  const { deepLinkRec, deepLinkPlayOpen, closeDeepLinkPlayer } =
    useRecordingPlaybackDeepLink(recordings);
  if (!deepLinkRec) {
    return null;
  }
  return (
    <PlayerDialog
      rec={deepLinkRec}
      open={deepLinkPlayOpen}
      onOpenChange={closeDeepLinkPlayer}
    />
  );
}
