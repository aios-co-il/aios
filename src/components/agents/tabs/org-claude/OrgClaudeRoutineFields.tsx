import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { OrgClaudeDraft } from "./useOrgClaude";

/** The fields copied from the routine in Claude, and the word that wakes it. */
export type RoutineFields = Partial<
  Pick<OrgClaudeDraft, "fireUrl" | "fireToken" | "wakeWord">
>;

export function OrgClaudeRoutineFields({
  draft,
  onChange,
}: {
  draft: OrgClaudeDraft;
  onChange: (change: RoutineFields) => void;
}) {
  return (
    <>
      <div className="space-y-1">
        <Label htmlFor="org-claude-url">כתובת ה-API של המשימה</Label>
        <Input
          id="org-claude-url"
          dir="ltr"
          placeholder="https://api.anthropic.com/v1/claude_code/routines/trig_…/fire"
          value={draft.fireUrl}
          onChange={(e) => onChange({ fireUrl: e.target.value })}
        />
      </div>
      <div className="space-y-1">
        <Label htmlFor="org-claude-token">טוקן</Label>
        <Input
          id="org-claude-token"
          dir="ltr"
          type="password"
          autoComplete="off"
          value={draft.fireToken}
          onChange={(e) => onChange({ fireToken: e.target.value })}
        />
      </div>
      <div className="space-y-1">
        <Label htmlFor="org-claude-word">מילת הפעלה</Label>
        <Input
          id="org-claude-word"
          value={draft.wakeWord}
          onChange={(e) => onChange({ wakeWord: e.target.value })}
        />
      </div>
    </>
  );
}
