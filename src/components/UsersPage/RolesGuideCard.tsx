import { Shield } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { useTerminology } from "@/hooks/useTerminology";
import type { UserRole } from "@/hooks/useUserRole";
import { roleBadgeColors } from "./userRoleStyles";

/** Explains user versus organization management and what each role sees. */
export function RolesGuideCard({
  roleLabels,
}: {
  roleLabels: Record<UserRole, string>;
}) {
  const { t } = useTerminology();

  return (
    <Card className="p-4 md:p-6 bg-blue-50 dark:bg-blue-950 border-blue-200 dark:border-blue-800">
      <h2 className="text-lg md:text-xl font-semibold mb-2 flex items-center gap-2">
        <Shield className="h-4 md:h-5 w-4 md:w-5" />
        הבנת מערכת הניהול
      </h2>
      <div className="mb-4 md:mb-6 p-3 md:p-4 bg-white dark:bg-gray-900 rounded-lg border">
        <h3 className="font-semibold mb-2 text-sm md:text-base">
          ההבדל בין ניהול משתמשים לניהול ארגונים:
        </h3>
        <ul className="text-xs md:text-sm space-y-2 mr-4">
          <li>
            <strong>• ניהול משתמשים (דף זה):</strong> הוספת עובדים/
            {t("role_campaigner", true)} לארגון שלך. הם לא מקבלים חשבון נפרד,
            אלא נכנסים למערכת שלך.
          </li>
          <li>
            <strong>• ניהול ארגונים (רק {t("role_super_admin")}):</strong> יצירת
            לקוחות SaaS חדשים שמקבלים חשבון נפרד לחלוטין.
          </li>
        </ul>
      </div>

      <h3 className="text-lg font-semibold mb-3">תפקידים זמינים:</h3>
      <div className="space-y-3">
        <RoleLine role="owner" label={roleLabels.owner}>
          גישה מלאה למערכת - רואה את כל הסוכנויות והלקוחות, יכול לנהל משתמשים
          ותפקידים
        </RoleLine>
        <RoleLine role="team_manager" label={roleLabels.team_manager}>
          מנהל צוות - רואה רק סוכנויות שמשוייכות אליו דרך קישורים לקמפיינר או
          ניהול ישיר. חייב להיות משויך לקמפיינר פעיל או לסוכנויות ספציפיות.
        </RoleLine>
        <RoleLine role="team_manager" label={roleLabels.team_manager}>
          מנהל צוות - רואה רק סוכנויות שמשוייכות אליו. חייב להיות משויך לקמפיינר
          פעיל.
        </RoleLine>
        <RoleLine role="campaigner" label={roleLabels.campaigner}>
          קמפיינר - רואה רק סוכנויות ולקוחות שמשוייכים לקמפיינר שלו. חייב להיות
          משויך לקמפיינר פעיל.
        </RoleLine>
      </div>
    </Card>
  );
}

/** One role's badge and what it sees. */
function RoleLine({
  role,
  label,
  children,
}: {
  role: UserRole;
  label: string;
  children: string;
}) {
  return (
    <div className="flex items-start gap-3">
      <Badge className={roleBadgeColors[role]}>{label}</Badge>
      <p className="text-sm text-muted-foreground">{children}</p>
    </div>
  );
}
