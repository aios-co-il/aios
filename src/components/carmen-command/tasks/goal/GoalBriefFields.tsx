import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { GoalForm } from "./goalPatch";

/** Title, business objective and completion criteria of a goal. */
export function GoalBriefFields({
  form,
  setField,
}: {
  form: GoalForm;
  setField: <K extends keyof GoalForm>(key: K, value: GoalForm[K]) => void;
}) {
  return (
    <>
      <div className="space-y-1.5">
        <Label htmlFor="goal-title">היעד</Label>
        <Input
          id="goal-title"
          value={form.title}
          onChange={(e) => setField("title", e.target.value)}
          placeholder="למשל: להוריד CPL של Detailit מתחת ל-40₪"
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="goal-brief">תיאור ומטרה עסקית</Label>
        <Textarea
          id="goal-brief"
          rows={4}
          value={form.brief}
          onChange={(e) => setField("brief", e.target.value)}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="goal-criteria">מתי זה נחשב הושלם</Label>
        <Textarea
          id="goal-criteria"
          rows={3}
          value={form.criteria}
          onChange={(e) => setField("criteria", e.target.value)}
          placeholder="קריטריונים מדידים, שורה לכל אחד"
        />
      </div>
    </>
  );
}
