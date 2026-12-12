import type { KeyboardEvent } from "react";
import { Textarea } from "@/components/ui/textarea";
import type { PageDraft } from "./pageEdit";

type Beat = Extract<PageDraft, { kind: "script" }>["beats"][number];
export type BeatText = "narration" | "on_screen" | "visual";

/** The limits workshop_edit_page keeps for each beat text. */
const BEAT_FIELDS: Array<{ key: BeatText; label: string; max: number }> = [
  { key: "narration", label: "קריינות", max: 1000 },
  { key: "on_screen", label: "על המסך", max: 300 },
  { key: "visual", label: "רואים", max: 1000 },
];

/** One beat of the script: its time, the three texts the user may change, and a pace warning. */
export function BeatFields({
  id,
  beat,
  warning,
  onChange,
  onKeyDown,
}: {
  id: string;
  beat: Beat;
  warning?: string;
  onChange: (key: BeatText, value: string) => void;
  onKeyDown: (event: KeyboardEvent) => void;
}) {
  return (
    <fieldset className="space-y-1.5 rounded-lg border p-3">
      <legend className="px-1 text-xs font-medium text-muted-foreground">
        {beat.start_s}–{beat.end_s} שנ׳
      </legend>
      {BEAT_FIELDS.map((field) => (
        <div key={field.key} className="space-y-0.5">
          <label htmlFor={`${id}-${field.key}`} className="block text-xs">
            {field.label}
          </label>
          <Textarea
            id={`${id}-${field.key}`}
            rows={2}
            maxLength={field.max}
            value={beat[field.key]}
            onChange={(event) => onChange(field.key, event.target.value)}
            onKeyDown={onKeyDown}
            className="min-h-0 resize-y bg-background text-sm leading-snug"
          />
        </div>
      ))}
      {warning ? (
        <p role="alert" className="text-xs text-destructive">
          {warning}
        </p>
      ) : null}
    </fieldset>
  );
}
