import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useOrgClaudeLines } from "./useOrgClaude";

/** Radix needs a non-empty value for the "every line" choice. */
const ANY_LINE = "any";

/** Which of the org's WhatsApp lines the Claude routine answers on; null is all of them. */
export function OrgClaudeLineSelect({
  tenantId,
  value,
  onChange,
  id = "org-claude-line",
  label = "קו וואטסאפ",
}: {
  tenantId: string;
  value: string | null;
  onChange: (lineId: string | null) => void;
  id?: string;
  label?: string;
}) {
  const lines = useOrgClaudeLines(tenantId);

  return (
    <div className="space-y-1">
      <Label htmlFor={id}>{label}</Label>
      <Select
        dir="rtl"
        value={value ?? ANY_LINE}
        onValueChange={(v) => onChange(v === ANY_LINE ? null : v)}
      >
        <SelectTrigger id={id}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ANY_LINE}>כל הקווים של הארגון</SelectItem>
          {(lines.data ?? []).map((line) => (
            <SelectItem key={line.id} value={line.id}>
              {line.display_name || "קו ללא שם"}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {lines.error && (
        <p className="text-xs text-destructive">
          טעינת הקווים נכשלה: {lines.error.message}
        </p>
      )}
    </div>
  );
}
