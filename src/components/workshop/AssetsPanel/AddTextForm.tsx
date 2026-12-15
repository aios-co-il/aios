import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

/** The text brief form: an optional title, the brief and the save button. */
export function AddTextForm({
  text,
  textTitle,
  busy,
  onText,
  onTextTitle,
  onSave,
}: {
  text: string;
  textTitle: string;
  busy: boolean;
  onText: (value: string) => void;
  onTextTitle: (value: string) => void;
  onSave: () => void;
}) {
  return (
    <div className="flex flex-col gap-2 rounded-xl border bg-card p-3">
      <Input
        value={textTitle}
        placeholder="שם הבריף (לא חובה)"
        onChange={(event) => onTextTitle(event.target.value)}
      />
      <Textarea
        value={text}
        rows={6}
        placeholder="הדביקי כאן בריף חיצוני, הנחיות מותג או כל טקסט שכרמן צריכה להכיר"
        onChange={(event) => onText(event.target.value)}
      />
      <div className="flex justify-end">
        <Button type="button" onClick={onSave} disabled={busy || !text.trim()}>
          שמירה
        </Button>
      </div>
    </div>
  );
}
