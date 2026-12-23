import { Loader2, Mic, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { useVoiceAnswer, VoiceState } from "./useVoiceAnswer";

/** Records an answer: press to start, press again to stop; spins while it is transcribed. */
export function VoiceButton({
  voice,
}: {
  voice: ReturnType<typeof useVoiceAnswer>;
}) {
  const recording = voice.state === "recording";
  if (voice.state === "unsupported") {
    return null;
  }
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

const VOICE_NOTE: Partial<Record<VoiceState, string>> = {
  recording: "מקליט… לחצו שוב על הכפתור כדי לעצור.",
  transcribing: "ממיר את ההקלטה לטקסט…",
  denied: "אין גישה למיקרופון. אפשר לאשר אותה בהגדרות הדפדפן, או לכתוב.",
  error: "ההקלטה לא תומללה. אפשר לנסות שוב או לכתוב.",
};

/** One line under the box that says what the microphone is doing, or why it failed. */
export function VoiceNote({ state }: { state: VoiceState }) {
  const note = VOICE_NOTE[state];
  if (!note) {
    return null;
  }
  return (
    <p
      className={cn(
        "mx-auto mt-1 max-w-2xl text-xs",
        state === "denied" || state === "error"
          ? "text-destructive"
          : "text-muted-foreground",
      )}
    >
      {note}
    </p>
  );
}
