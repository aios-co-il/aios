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
  type ClaudeMember,
  useClaudeMembers,
  useSetClaudeMember,
} from "./useClaudeMembers";
import { OrgMemberPhones } from "./OrgMemberPhones";
import { parsePhones, useOrgClaudeEnabled } from "./useOrgClaude";

/**
 * Carmen settings → מוחות וחיבורים → "מי יכול לחבר Claude אישי": an org admin picks the members
 * who may connect their own Claude and the WhatsApp phone each one writes from. The member then
 * connects it in their personal area (MyClaudeCard). Shown only when the org has the switch on.
 */
export function OrgClaudeMembers({ tenantId }: { tenantId: string }) {
  const enabled = useOrgClaudeEnabled(tenantId);

  if (!enabled.data) {
    return null;
  }
  return (
    <>
      <MembersCard tenantId={tenantId} />
      <OrgMemberPhones tenantId={tenantId} />
    </>
  );
}

function MembersCard({ tenantId }: { tenantId: string }) {
  const members = useClaudeMembers(tenantId);

  return (
    <Card dir="rtl">
      <CardHeader>
        <CardTitle className="text-base">מי יכול לחבר Claude אישי</CardTitle>
        <CardDescription>
          לכל משתמש שמאשרים כאן יש Claude משלו: רק הודעות מהטלפון שלו מגיעות
          אליו. את החיבור עצמו המשתמש עושה באזור האישי שלו. מנהלי הארגון מחברים
          את שלהם בכרטיס שלמעלה, ולכן הם לא ברשימה.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {members.error && (
          <p className="text-sm text-destructive">
            לא הצלחתי לטעון את המשתמשים: {members.error.message}
          </p>
        )}
        {members.data?.length === 0 && (
          <p className="text-sm text-muted-foreground">
            אין בארגון משתמשים שאינם מנהלים.
          </p>
        )}
        {members.data?.map((member) => (
          <MemberRow
            key={`${member.user_id}:${member.phone ?? ""}`}
            tenantId={tenantId}
            member={member}
          />
        ))}
      </CardContent>
    </Card>
  );
}

function MemberRow({
  tenantId,
  member,
}: {
  tenantId: string;
  member: ClaudeMember;
}) {
  const save = useSetClaudeMember(tenantId);
  const [phone, setPhone] = useState(member.phone ?? "");
  const name = member.full_name || member.email || "משתמש ללא שם";
  const changed = phone.trim() !== (member.phone ?? "");

  function remove() {
    if (confirm(`להפסיק את ה-Claude האישי של ${name}?`)) {
      save.mutate({ userId: member.user_id, phone: null });
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="min-w-40 flex-1">
        <div className="text-sm font-medium">{name}</div>
        <div className="text-xs text-muted-foreground">
          {memberStatus(member)}
        </div>
      </div>
      <Input
        className="w-44"
        dir="ltr"
        type="tel"
        placeholder="0501234567"
        aria-label={`הטלפון של ${name}`}
        value={phone}
        onChange={(e) => setPhone(e.target.value)}
      />
      <Button
        size="sm"
        aria-label={`שמירת ההרשאה של ${name}`}
        disabled={!changed || !parsePhones(phone).length || save.isPending}
        onClick={() => save.mutate({ userId: member.user_id, phone })}
      >
        {member.phone ? "עדכון" : "אישור"}
      </Button>
      {member.phone && (
        <Button
          size="sm"
          variant="outline"
          aria-label={`ביטול ההרשאה של ${name}`}
          disabled={save.isPending}
          onClick={remove}
        >
          ביטול
        </Button>
      )}
    </div>
  );
}

function memberStatus(member: ClaudeMember) {
  if (!member.phone) {
    return "ללא הרשאה";
  }
  return member.connected ? "מחובר" : "מורשה, עוד לא חיבר";
}
