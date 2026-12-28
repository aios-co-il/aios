import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

/**
 * The phones that may wake the Claude being connected. A member who is not an admin has the one
 * phone an admin set (fixedPhone), shown and not editable; anyone else types a list.
 */
export function OrgClaudePhones({
  fixedPhone,
  isMine,
  value,
  missing,
  onChange,
}: {
  fixedPhone: string | null;
  /** Whether the connection is the signed-in user's own. */
  isMine: boolean;
  value: string;
  /** Whether saving waits only for a phone. */
  missing: boolean;
  onChange: (phones: string) => void;
}) {
  if (fixedPhone) {
    return (
      <p className="text-sm text-muted-foreground">
        {isMine ? "הטלפון שלך" : "הטלפון של המשתמש"}, כפי שהגדיר מנהל הארגון:{" "}
        <span dir="ltr">{fixedPhone}</span>
      </p>
    );
  }
  return (
    <div className="space-y-1">
      <Label htmlFor="org-claude-phones">טלפונים מורשים (אחד בשורה)</Label>
      <Textarea
        id="org-claude-phones"
        dir="ltr"
        rows={3}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      {missing && (
        <p role="alert" className="text-xs text-destructive">
          כדי לשמור, כתבו לפחות מספר טלפון אחד. בלי טלפון מורשה אף הודעה לא תגיע
          ל-Claude.
        </p>
      )}
    </div>
  );
}
