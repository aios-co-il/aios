import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/**  Sender Fields. */
export function SenderFields({
  local,
  domain,
  fromName,
  onLocalChange,
  onDomainChange,
  onFromNameChange,
}: {
  local: string;
  domain: string;
  fromName: string;
  onLocalChange: (v: string) => void;
  onDomainChange: (v: string) => void;
  onFromNameChange: (v: string) => void;
}) {
  return (
    <div className="flex flex-wrap items-end gap-2">
      <div className="space-y-1">
        <Label className="text-xs text-muted-foreground">
          שם תיבה (לפני @)
        </Label>
        <Input
          value={local}
          onChange={(e) => onLocalChange(e.target.value)}
          placeholder="pdpsagot"
          className="w-32"
          dir="ltr"
        />
      </div>
      <span className="pb-2 text-muted-foreground">@</span>
      <div className="space-y-1">
        <Label className="text-xs text-muted-foreground">
          דומיין מאומת ב-Resend
        </Label>
        <Input
          value={domain}
          onChange={(e) => onDomainChange(e.target.value)}
          placeholder="aios.co.il"
          className="w-48"
          dir="ltr"
        />
      </div>
      <div className="space-y-1">
        <Label className="text-xs text-muted-foreground">
          שם תצוגה (אופציונלי)
        </Label>
        <Input
          value={fromName}
          onChange={(e) => onFromNameChange(e.target.value)}
          placeholder="Pd Psagot"
          className="w-44"
        />
      </div>
    </div>
  );
}
