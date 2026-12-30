import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { type ClaudeOwner, useClaudeOwners } from "./useClaudeOwners";

/** Radix needs a non-empty value for the signed-in user's own choice. */
const MYSELF = "me";

/** For a super admin: whose connection is saved; null is the signed-in user's own. */
export function OrgClaudeOwnerSelect({
  tenantId,
  value,
  onChange,
}: {
  tenantId: string;
  value: ClaudeOwner | null;
  onChange: (owner: ClaudeOwner | null) => void;
}) {
  const { owners, error } = useClaudeOwners(tenantId);

  return (
    <div className="space-y-1">
      <Label htmlFor="org-claude-owner">על שם מי החיבור</Label>
      <Select
        dir="rtl"
        value={value?.userId ?? MYSELF}
        onValueChange={(id) =>
          onChange(owners.find((o) => o.userId === id) ?? null)
        }
      >
        <SelectTrigger id="org-claude-owner">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={MYSELF}>על שמי</SelectItem>
          {owners.map((o) => (
            <SelectItem key={o.userId} value={o.userId}>
              {o.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <p className="text-xs text-muted-foreground">
        בוחרים את מי שהקונקטור של AIOS ב-Claude מחובר עם המשתמש שלו. אם זה משתמש
        אחר, התשובות לא יחזרו לוואטסאפ.
      </p>
      {error && (
        <p className="text-xs text-destructive">
          טעינת המשתמשים נכשלה: {error.message}
        </p>
      )}
    </div>
  );
}
