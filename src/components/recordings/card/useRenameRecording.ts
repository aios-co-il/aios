import { useState } from "react";
import type { FeedRecording } from "./types";

/** Rename dialog state; saving keeps the dialog open when the parent's mutation fails. */
export function useRenameRecording(
  rec: FeedRecording,
  onRename: (rec: FeedRecording, name: string) => Promise<void>,
) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState("");
  const [isRenaming, setIsRenaming] = useState(false);

  function start() {
    setValue(rec.meeting_topic || "");
    setOpen(true);
  }

  async function save() {
    const nextName = value.trim();
    if (!nextName || nextName === (rec.meeting_topic || "").trim()) {
      return;
    }
    setIsRenaming(true);
    try {
      await onRename(rec, nextName);
      setOpen(false);
    } catch {
      // The parent mutation shows the error toast; keep the dialog open.
    } finally {
      setIsRenaming(false);
    }
  }

  return { open, setOpen, value, setValue, isRenaming, start, save };
}

export type RenameRecording = ReturnType<typeof useRenameRecording>;
