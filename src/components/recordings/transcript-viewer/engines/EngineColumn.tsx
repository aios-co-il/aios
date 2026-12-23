import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

interface EngineColumnProps {
  title: string;
  /** What the run cost, or why there is no transcript. */
  note: string;
  transcript: string | null;
  running: boolean;
  isCurrent: boolean;
  applying: boolean;
  /** Missing for the original transcript, which no engine can write again. */
  onRun?: () => void;
  onApply: (transcript: string) => void;
}

/** One transcript of the comparison: run the engine, read it, or make it the recording's own. */
export function EngineColumn(props: EngineColumnProps) {
  const { transcript, running } = props;
  return (
    <section className="flex min-h-0 flex-col gap-2 rounded-lg border p-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-medium">{props.title}</h3>
        <span className="text-xs text-muted-foreground">{props.note}</span>
      </div>
      <div className="flex gap-2">
        {props.onRun && (
          <Button
            size="sm"
            variant="outline"
            onClick={props.onRun}
            disabled={running}
          >
            {running && <Loader2 className="ml-1 h-4 w-4 animate-spin" />}
            {running ? "מתמלל..." : transcript ? "תמלל שוב" : "תמלל"}
          </Button>
        )}
        {transcript && (
          <Button
            size="sm"
            onClick={() => props.onApply(transcript)}
            disabled={props.isCurrent || props.applying}
          >
            {props.isCurrent ? "התמלול הנוכחי" : "השתמש בתמלול הזה"}
          </Button>
        )}
      </div>
      <pre className="h-[50vh] overflow-y-auto whitespace-pre-wrap break-words text-right font-sans text-sm leading-6">
        {transcript}
      </pre>
    </section>
  );
}
