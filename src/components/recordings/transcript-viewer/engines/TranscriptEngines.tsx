import { useState } from "react";
import { AudioLines } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { EngineColumn } from "./EngineColumn";
import { AUDIO_ENGINES } from "../../../../../supabase/functions/_shared/transcription-engines/engines.ts";
import { costLabel, ENGINE_LABELS, failureLabel } from "./engineLabels";
import { OrgEngineSelect } from "./OrgEngineSelect";
import {
  isRunning,
  useApplyTranscript,
  useRecordingTranscripts,
  useRunEngine,
} from "./useRecordingTranscripts";

interface TranscriptEnginesProps {
  tenantId: string;
  recordingId: string;
  /** Every row of the meeting, so grouped files keep the same transcript. */
  recordingIds: Array<string>;
  transcript: string;
  onApplied: (transcript: string) => void;
}

/** Transcribes the meeting again with another engine and compares the results side by side. */
export function TranscriptEngines(props: TranscriptEnginesProps) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
        <AudioLines className="ml-1 h-4 w-4" />
        תמלול במנוע אחר
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[92vh] max-w-6xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>השוואת תמלולים</DialogTitle>
            <DialogDescription>
              התמלול של ההקלטה מוחלף רק כשבוחרים בו.
            </DialogDescription>
          </DialogHeader>
          <EngineComparison {...props} />
          <OrgEngineSelect tenantId={props.tenantId} />
        </DialogContent>
      </Dialog>
    </>
  );
}

function EngineComparison(props: TranscriptEnginesProps) {
  const { data: rows = [], isError } = useRecordingTranscripts(
    props.tenantId,
    props.recordingId,
  );
  const run = useRunEngine(props.recordingId);
  const apply = useApplyTranscript(
    props.tenantId,
    props.recordingIds,
    props.onApplied,
  );

  if (isError) {
    return <p className="text-sm text-destructive">התמלולים לא נטענו.</p>;
  }
  const original =
    rows.find((row) => row.engine === "original")?.transcript ??
    props.transcript;
  return (
    <div className="grid gap-3 md:grid-cols-3">
      <EngineColumn
        title="מקורי"
        note=""
        transcript={original || null}
        running={false}
        isCurrent={isSame(original, props.transcript)}
        applying={apply.isPending}
        onApply={(transcript) => apply.mutate(transcript)}
      />
      {AUDIO_ENGINES.map((engine) => {
        const row = rows.find((r) => r.engine === engine);
        return (
          <EngineColumn
            key={engine}
            title={ENGINE_LABELS[engine]}
            note={
              row?.status === "failed"
                ? failureLabel(row.error)
                : costLabel(row?.cost_usd ?? null)
            }
            transcript={row?.transcript ?? null}
            running={
              (!!row && isRunning(row)) ||
              (run.isPending && run.variables === engine)
            }
            isCurrent={isSame(row?.transcript, props.transcript)}
            applying={apply.isPending}
            onRun={() => run.mutate(engine)}
            onApply={(transcript) => apply.mutate(transcript)}
          />
        );
      })}
    </div>
  );
}

function isSame(a: string | null | undefined, b: string): boolean {
  return !!a && a.trim() === b.trim();
}
