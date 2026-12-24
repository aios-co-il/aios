import { Card } from "@/components/ui/card";
import { ApprovalSwitch } from "./ApprovalSwitch";

/** The org's approval switches: for its agents, its members' own Claude and its automations' follow-ups. */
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
      <ApprovalSwitch
        setting="follow_ups_require_approval"
        label="פולואפים אוטומטיים רק באישור"
        description="כשהמתג דולק, הודעת וואטסאפ או מייל שאוטומציה שולחת לליד או ללקוח אחרי שלב המתנה, ופולואפ של סוכן הלידים, מחכים כאן לאישור. דחייה עוצרת את המשך האוטומציה לאותו ליד. הודעות למספר, לקבוצה או לכתובת קבועים שהוגדרו באוטומציה לא מחכות."
      />
    </Card>
  );
}
