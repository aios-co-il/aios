import { useState } from "react";
import { CRON_PRESETS, type CronJob } from "./cronJob";

/** The edit dialog's job and form: preset, typed expression and active flag. */
export function useCronJobEdit() {
  const [editing, setEditing] = useState<CronJob | null>(null);
  const [preset, setPreset] = useState("__custom");
  const [custom, setCustom] = useState("");
  const [active, setActive] = useState(true);

  /** Fill the form from the job and open the dialog. */
  function openEdit(job: CronJob) {
    const match = CRON_PRESETS.find((p) => p.value === job.schedule);
    setPreset(match ? match.value : "__custom");
    setCustom(job.schedule);
    setActive(job.active);
    setEditing(job);
  }

  /** Pick a preset; a real preset also replaces the typed expression. */
  function choosePreset(value: string) {
    setPreset(value);
    if (value !== "__custom") {
      setCustom(value);
    }
  }

  return {
    editing,
    close: () => setEditing(null),
    openEdit,
    preset,
    choosePreset,
    custom,
    setCustom,
    active,
    setActive,
  };
}

export type CronJobEdit = ReturnType<typeof useCronJobEdit>;
