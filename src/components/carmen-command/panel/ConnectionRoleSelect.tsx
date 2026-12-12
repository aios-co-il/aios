import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { CarmenConnectionRole } from "../../../../supabase/functions/_shared/carmen-connection-role.ts";

/** Picks a connection's Carmen role: primary, secondary or off. */
export function ConnectionRoleSelect({
  role,
  disabled,
  onChange,
}: {
  role: CarmenConnectionRole;
  disabled: boolean;
  onChange: (role: CarmenConnectionRole) => void;
}) {
  return (
    <Select
      value={role}
      onValueChange={(v) => onChange(v as CarmenConnectionRole)}
      disabled={disabled}
    >
      <SelectTrigger className="h-8 w-28">
        <SelectValue />
      </SelectTrigger>
      <SelectContent className="z-[120]">
        <SelectItem value="primary">ראשי</SelectItem>
        <SelectItem value="secondary">משני</SelectItem>
        <SelectItem value="none">כבוי לכרמן</SelectItem>
      </SelectContent>
    </Select>
  );
}
