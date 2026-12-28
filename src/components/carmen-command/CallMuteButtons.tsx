import { Mic, MicOff, Volume2, VolumeX } from "lucide-react";

interface CallMuteButtonsProps {
  muted: boolean;
  outputMuted: boolean;
  assistantName: string;
  onToggleMute: () => void;
  onToggleOutputMute: () => void;
}

/** A live call's two switches at the text box: the user's microphone and the assistant's voice. */
export function CallMuteButtons({
  muted,
  outputMuted,
  assistantName,
  onToggleMute,
  onToggleOutputMute,
}: CallMuteButtonsProps) {
  return (
    <>
      <button
        onClick={onToggleMute}
        title={muted ? "מיקרופון" : "השתק מיקרופון"}
        className={buttonClass(muted)}
      >
        {muted ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
      </button>
      <button
        onClick={onToggleOutputMute}
        title={outputMuted ? "השמע" : `השתק ${assistantName}`}
        className={buttonClass(outputMuted)}
      >
        {outputMuted ? (
          <VolumeX className="h-4 w-4" />
        ) : (
          <Volume2 className="h-4 w-4" />
        )}
      </button>
    </>
  );
}

function buttonClass(muted: boolean): string {
  return `order-4 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border transition-all sm:order-none ${
    muted
      ? "border-[var(--cc-warn)] bg-[rgba(251,191,36,0.15)] text-[var(--cc-warn)]"
      : "border-[var(--cc-line)] text-[var(--cc-text-dim)] hover:text-[var(--cc-accent)]"
  }`;
}
