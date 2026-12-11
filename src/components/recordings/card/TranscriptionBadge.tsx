import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { FeedRecording } from "./types";

/** Transcribed / transcribing / failed badge over the thumbnail. */
export function TranscriptionBadge({ rec }: { rec: FeedRecording }) {
  if (rec.transcription) {
    return (
      <Badge
        variant="outline"
        className="text-green-600 border-green-600 bg-background/90"
      >
        <CheckCircle2 className="h-3 w-3 ml-1" />
        תומלל
      </Badge>
    );
  }
  if (rec.transcription_status === "processing") {
    return (
      <Badge
        variant="outline"
        className="text-blue-600 border-blue-600 bg-background/90"
      >
        <Loader2 className="h-3 w-3 ml-1 animate-spin" />
        מתמלל
      </Badge>
    );
  }
  if (rec.transcription_status === "failed") {
    return (
      <Badge
        variant="outline"
        className="text-destructive border-destructive bg-background/90"
      >
        <AlertCircle className="h-3 w-3 ml-1" />
        נכשל
      </Badge>
    );
  }
  return null;
}
