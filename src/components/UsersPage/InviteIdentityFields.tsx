import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { UserRole } from "@/hooks/useUserRole";
import type { InviteForm } from "./useInviteForm";

/** The new member's email, name and role. */
export function InviteIdentityFields({
  form,
  roleLabels,
}: {
  form: InviteForm;
  roleLabels: Record<UserRole, string>;
}) {
  return (
    <>
      <div>
        <Label htmlFor="invite-email">אימייל משתמש</Label>
        <Input
          id="invite-email"
          type="email"
          value={form.email}
          onChange={(e) => form.setEmail(e.target.value)}
          placeholder="user@example.com"
        />
      </div>
      <div>
        <Label htmlFor="invite-full-name">שם מלא (אופציונלי)</Label>
        <Input
          id="invite-full-name"
          type="text"
          value={form.fullName}
          onChange={(e) => form.setFullName(e.target.value)}
          placeholder="שם מלא של המשתמש"
        />
      </div>
      <div>
        <Label htmlFor="invite-role">תפקיד</Label>
        <Select
          value={form.role}
          onValueChange={(value) => form.changeRole(value as UserRole)}
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {Object.entries(roleLabels).map(([value, label]) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </>
  );
}
