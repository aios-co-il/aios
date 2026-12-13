import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { useCreateDevTask } from "./useCreateDevTask";

type Form = ReturnType<typeof useCreateDevTask>;

/** Title, problem, expected behaviour and acceptance fields of a new dev task. */
export function DevTaskBriefFields({
  fields,
  setters,
}: {
  fields: Form["fields"];
  setters: Form["setters"];
}) {
  return (
    <>
      <div className="space-y-1.5">
        <Label htmlFor="dev-title">כותרת</Label>
        <Input
          id="dev-title"
          value={fields.title}
          onChange={(e) => setters.setTitle(e.target.value)}
        />
      </div>
      <BriefTextarea
        id="dev-problem"
        label="הבעיה / הבקשה"
        rows={4}
        value={fields.problem}
        onChange={setters.setProblem}
      />
      <BriefTextarea
        id="dev-expected"
        label="מה צריך לקרות"
        rows={3}
        value={fields.expected}
        onChange={setters.setExpected}
      />
      <BriefTextarea
        id="dev-acceptance"
        label="קריטריוני קבלה"
        rows={3}
        value={fields.acceptance}
        onChange={setters.setAcceptance}
      />
    </>
  );
}

/** One labelled multi-line field of the brief. */
function BriefTextarea({
  id,
  label,
  rows,
  value,
  onChange,
}: {
  id: string;
  label: string;
  rows: number;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Textarea
        id={id}
        rows={rows}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}
