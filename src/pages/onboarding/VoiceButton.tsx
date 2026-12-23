import { Loader2, Mic, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { useVoiceAnswer } from "./useVoiceAnswer";

/** Records an answer: press to start, press again to stop; spins while it is transcribed. */
export function VoiceButton({
  voice,
}: {
  voice: ReturnType<typeof useVoiceAnswer>;
}) {
  const recording = voice.state === "recording";
  return (
    <Button
      type="button"
      size="icon"
      variant={recording ? "destructive" : "outline"}
      disabled={voice.state === "transcribing"}
      onClick={() => (recording ? voice.stop() : void voice.start())}
      aria-label={recording ? "לעצור הקלטה" : "להקליט תשובה"}
    >
      {voice.state === "transcribing" ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : recording ? (
        <Square className="h-4 w-4" />
      ) : (
        <Mic className="h-4 w-4" />
      )}
    </Button>
  );
}
