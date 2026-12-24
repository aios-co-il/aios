import { Card } from "@/components/ui/card";
import { ApprovalSwitch } from "./ApprovalSwitch";

/** The org's approval switches: one for its agents, one for its members' own Claude. */
export function OutboundApprovalCard() {
  return (
    <Card className="space-y-4 p-4" dir="rtl">
      <ApprovalSwitch
        setting="outbound_requires_approval"
        label="לשלוח רק באישור"
        description="כשהמתג דולק, הודעת וואטסאפ לליד, ללקוח או למספר חופשי, ושינוי סטטוס של ליד, מחכים כאן לאישור ולא מתבצעים מיד. ההגדרה חלה על כל הסוכנים בארגון. הודעות לצוות והתשובה בשיחה עצמה לא מחכות."
      />
      <ApprovalSwitch
        setting="own_claude_requires_approval"
        label="הודעות מ-Claude אישי רק באישור"
        description="כשהמתג דולק, הודעת וואטסאפ שה-Claude המחובר של משתמש בארגון יוזם מחכה כאן לאישור. כשהוא כבוי, היא יוצאת מיד מהקווים של הארגון ונרשמת בהיסטוריה, עד 30 הודעות בשעה. מעבר לזה היא מחכה לאישור. מחיקות, כספים ושינויי הגדרות מחכים תמיד."
      />
    </Card>
  );
}
