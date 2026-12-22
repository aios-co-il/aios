import { useEffect, useState } from "react";
import { useRegenerateRecordingSummary } from "@/hooks/useRegenerateRecordingSummary";
import type { ShareableRecording } from "../ShareSummaryDialog";
import { stripPlaybackFromSummary } from "@/lib/summaryPlaybackMarkdown";
import { useSaveSummary } from "./useSaveSummary";

/**
 * The shown summary and its edit draft: reset from the recording each time
 * the dialog opens, and replaced by a save or a regenerated summary.
 */
export function useSummaryEditor({
  open,
  recording,
  tenantId,
  recordingIds,
  onSaved,
}: {
  open: boolean;
  recording: ShareableRecording;
  tenantId: string;
  recordingIds?: Array<string>;
  onSaved?: (summaryMd: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [summaryMd, setSummaryMd] = useState(recording.summary_md || "");
  const [draft, setDraft] = useState(recording.summary_md || "");

  useEffect(() => {
    if (!open) {
      return;
    }
    const next = stripPlaybackFromSummary(recording.summary_md || "");
    setSummaryMd(next);
    setDraft(next);
    setEditing(false);
  }, [open, recording.id, recording.summary_md]);

  const ids = recordingIds?.length ? recordingIds : [recording.id];
  function apply(nextSummary: string) {
    setSummaryMd(nextSummary);
    setDraft(nextSummary);
    setEditing(false);
  }

  const saveMutation = useSaveSummary(ids, apply, onSaved);
  const regenerateMutation = useRegenerateRecordingSummary({
    tenantId,
    recordingIds: ids,
    onRegenerated: (nextSummary) => {
      apply(nextSummary);
      onSaved?.(nextSummary);
    },
  });

  return {
    summaryMd,
    draft,
    setDraft,
    editing,
    dirty: draft !== summaryMd,
    startEditing: () => {
      setDraft(summaryMd);
      setEditing(true);
    },
    cancelEditing: () => {
      setDraft(summaryMd);
      setEditing(false);
    },
    save: () => saveMutation.mutate(stripPlaybackFromSummary(draft)),
    saving: saveMutation.isPending,
    regenerate: () => regenerateMutation.mutate(),
    regenerating: regenerateMutation.isPending,
  };
}

export type SummaryEditor = ReturnType<typeof useSummaryEditor>;
