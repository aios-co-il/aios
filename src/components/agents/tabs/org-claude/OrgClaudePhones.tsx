import { OrgClaudePeople } from "./OrgClaudePeople";
import type { DraftAccess } from "./useDraftAccess";

/**
 * Who may wake the Claude being connected. A member who is not an admin has the one phone an admin
 * set (fixedPhone), shown and not editable; for anyone else, the members of the org with a switch
 * each, or a note that a saved connection keeps its phones.
 */
export function OrgClaudePhones({
  tenantId,
  fixedPhone,
  isMine,
  access,
  missing,
  onChange,
}: {
  tenantId: string;
  fixedPhone: string | null;
  /** Whether the connection is the signed-in user's own. */
  isMine: boolean;
  access: DraftAccess | null;
  /** Whether saving waits only for a phone. */
  missing: boolean;
  onChange: (userId: string, allowed: boolean) => void;
}) {
  if (fixedPhone) {
    return (
      <p className="text-sm text-muted-foreground">
        {isMine ? "הטלפון שלך" : "הטלפון של המשתמש"}, כפי שהגדיר מנהל הארגון:{" "}
        <span dir="ltr">{fixedPhone}</span>
      </p>
    );
  }
  if (!access) {
    return null;
  }
  if (access.error) {
    return (
      <p role="alert" className="text-xs text-destructive">
        טעינת חברי הארגון נכשלה: {access.error.message}
      </p>
    );
  }
  if (access.keepsSaved) {
    return (
      <p className="text-sm text-muted-foreground">
        יש כבר חיבור שמור לקו הזה. השמירה תחליף את המשימה ואת מילת ההפעלה, ומי
        שמורשה למעלה יישאר מורשה.
      </p>
    );
  }
  return (
    <div className="space-y-2">
      <p className="text-sm font-medium">מי מגיע ל-Claude הזה</p>
      <p className="text-xs text-muted-foreground">
        כברירת מחדל רק מי שהחיבור שלו. מי שמורשה מקבל תשובות בהרשאות ובחיבורים
        האישיים שלו.
      </p>
      <OrgClaudePeople
        tenantId={tenantId}
        rows={access.rows}
        allowed={access.allowed}
        onChange={(row, on) => row.userId && onChange(row.userId, on)}
      />
      {missing && (
        <p role="alert" className="text-xs text-destructive">
          כדי לשמור, צריך לפחות אדם אחד מורשה עם מספר טלפון. בלי זה אף הודעה לא
          תגיע ל-Claude.
        </p>
      )}
    </div>
  );
}
