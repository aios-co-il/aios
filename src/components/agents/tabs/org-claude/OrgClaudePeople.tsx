import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { type AccessRow, samePhone } from "./claudeAccess";
import { useSetMemberPhone } from "./useMemberPhones";
import { parsePhones } from "./useOrgClaude";

/**
 * The members of the org, each with a switch: allowed to reach the Claude, or blocked. Whoever is
 * allowed is answered with the permissions of the member whose Claude it is, so only that member
 * can be switched on; anyone else who is already allowed can only be blocked.
 */
export function OrgClaudePeople({
  tenantId,
  ownerId,
  rows,
  allowed,
  disabled = false,
  onChange,
}: {
  tenantId: string;
  /** The member whose Claude it is. */
  ownerId: string | null;
  rows: ReadonlyArray<AccessRow>;
  allowed: ReadonlyArray<string>;
  disabled?: boolean;
  onChange: (row: AccessRow & { phone: string }, allowed: boolean) => void;
}) {
  return (
    <div className="space-y-2">
      <p className="text-xs text-muted-foreground">
        מי שמורשה מקבל תשובות בהרשאות ובחיבורים האישיים של בעל החיבור. לכן כרגע
        אפשר לפתוח רק את בעל החיבור עצמו. הוספת אנשים אחרים תיפתח כשכל אחד יקבל
        מידע לפי ההרשאות שלו בארגון.
      </p>
      {rows.map((row) => {
        const { phone } = row;
        const open =
          phone !== null && allowed.some((other) => samePhone(other, phone));
        return (
          <div
            key={row.userId ?? phone}
            // The phone field may drop to its own line on a narrow screen; a switch stays beside the name.
            className={cn(
              "flex items-center gap-2",
              phone === null && "flex-wrap",
            )}
          >
            <div
              className={cn("flex-1", phone === null ? "min-w-40" : "min-w-0")}
            >
              <div className="text-sm font-medium">
                {row.name}
                {row.isOwner && " (בעלים)"}
              </div>
              <div className="text-xs text-muted-foreground">
                {phone ? <span dir="ltr">{phone}</span> : "אין מספר רשום"}
                {row.note && ` · ${row.note}`}
              </div>
            </div>
            {phone !== null ? (
              <label className="flex shrink-0 items-center gap-2 text-xs">
                {open ? "מורשה" : "חסום"}
                <Switch
                  aria-label={`גישה של ${row.userId ? row.name : phone}`}
                  checked={open}
                  disabled={disabled || (!open && row.userId !== ownerId)}
                  onCheckedChange={(on) => onChange({ ...row, phone }, on)}
                />
              </label>
            ) : (
              row.userId && (
                <AddPhone
                  tenantId={tenantId}
                  userId={row.userId}
                  name={row.name}
                />
              )
            )}
          </div>
        );
      })}
    </div>
  );
}

function AddPhone({
  tenantId,
  userId,
  name,
}: {
  tenantId: string;
  userId: string;
  name: string;
}) {
  const save = useSetMemberPhone(tenantId);
  const [phone, setPhone] = useState("");

  return (
    <div className="flex items-center gap-2">
      <Input
        className="w-36"
        dir="ltr"
        type="tel"
        placeholder="0501234567"
        aria-label={`מספר חדש של ${name}`}
        value={phone}
        onChange={(e) => setPhone(e.target.value)}
      />
      <Button
        size="sm"
        variant="outline"
        aria-label={`הוספת המספר של ${name}`}
        disabled={!parsePhones(phone).length || save.isPending}
        onClick={() => save.mutate({ userId, phone })}
      >
        הוספה
      </Button>
    </div>
  );
}
