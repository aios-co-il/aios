import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  knownPhoneNote,
  type MemberPhone,
  useMemberPhones,
  useSetMemberPhone,
} from "./useMemberPhones";
import { parsePhones } from "./useOrgClaude";

/**
 * Carmen settings → מוחות וחיבורים → "מספרי הוואטסאפ של חברי הארגון": an org admin sets the
 * WhatsApp phone of each member, admins included. A phone AIOS already holds for the member is
 * filled in for the admin to approve. The org's Claude is then told who wrote from that phone; who
 * may reach it is set per connection (OrgClaudeAccess). Shown under OrgClaudeMembers, so only with the switch on.
 */
export function OrgMemberPhones({ tenantId }: { tenantId: string }) {
  const members = useMemberPhones(tenantId);

  return (
    <Card dir="rtl">
      <CardHeader>
        <CardTitle className="text-base">
          מספרי הוואטסאפ של חברי הארגון
        </CardTitle>
        <CardDescription>
          כשמישהו כותב מהמספר שרשום כאן, ה-Claude של הארגון יודע מי הוא ומה
          תפקידו. מספר שכבר רשום במערכת מופיע כאן מעצמו, ומנהל מאשר אותו
          ב"שמירה". מי מגיע ל-Claude קובעים במתגים שבכרטיס של Claude. מחיקה או
          שינוי של מספר חוסמים שם את המספר הקודם.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {members.error && (
          <p className="text-sm text-destructive">
            לא הצלחתי לטעון את המשתמשים: {members.error.message}
          </p>
        )}
        {members.data?.map((member) => (
          <PhoneRow
            key={`${member.user_id}:${member.phone ?? member.known_phone ?? ""}`}
            tenantId={tenantId}
            member={member}
          />
        ))}
      </CardContent>
    </Card>
  );
}

function PhoneRow({
  tenantId,
  member,
}: {
  tenantId: string;
  member: MemberPhone;
}) {
  const save = useSetMemberPhone(tenantId);
  const [phone, setPhone] = useState(member.phone ?? member.known_phone ?? "");
  const name = member.full_name || member.email || "משתמש ללא שם";
  const changed = phone.trim() !== (member.phone ?? "");

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="min-w-40 flex-1">
        <div className="text-sm font-medium">{name}</div>
        {member.known_phone && (
          <div className="text-xs text-muted-foreground">
            {knownPhoneNote(member)}
          </div>
        )}
      </div>
      <Input
        className="w-44"
        dir="ltr"
        type="tel"
        placeholder="0501234567"
        aria-label={`מספר הוואטסאפ של ${name}`}
        value={phone}
        onChange={(e) => setPhone(e.target.value)}
      />
      <Button
        size="sm"
        aria-label={`שמירת המספר של ${name}`}
        disabled={!changed || !parsePhones(phone).length || save.isPending}
        onClick={() => save.mutate({ userId: member.user_id, phone })}
      >
        שמירה
      </Button>
      {member.phone && (
        <Button
          size="sm"
          variant="outline"
          aria-label={`מחיקת המספר של ${name}`}
          disabled={save.isPending}
          onClick={() => save.mutate({ userId: member.user_id, phone: null })}
        >
          מחיקה
        </Button>
      )}
    </div>
  );
}
